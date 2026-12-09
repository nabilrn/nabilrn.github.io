import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import worker from '../worker/src/index.ts';

const origin = 'https://portfolio.nabilrn.space';
const api = 'https://metrics.example';
const env = (overrides = {}) => ({
  ALLOWED_ORIGIN: origin,
  READ_LIMITER: { limit: async () => ({ success: true }) },
  WRITE_LIMITER: { limit: async () => ({ success: true }) },
  DB: { prepare() { throw new Error('Unexpected database access'); } },
  ...overrides,
});
const post = (path, body, headers = {}) => new Request(api + path, {
  method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
  body: typeof body === 'string' ? body : JSON.stringify(body),
});

test('rejects missing or foreign write origin before DB', async () => {
  const missing = new Request(api + '/analytics/view', { method: 'POST', body: '{}' });
  assert.equal((await worker.fetch(missing, env())).status, 403);
  const denied = await worker.fetch(post('/analytics/view', {}, { Origin: 'https://evil.example' }), env());
  assert.equal(denied.status, 403);
  assert.equal(denied.headers.get('Access-Control-Allow-Origin'), null);
});

test('preflight permits only configured origin and caches for 10 minutes', async () => {
  const response = await worker.fetch(new Request(api + '/analytics/view', { method: 'OPTIONS', headers: { Origin: origin } }), env());
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
  assert.equal(response.headers.get('Access-Control-Max-Age'), '600');
  assert.match(response.headers.get('Vary'), /Origin/);
});

test('rate limited GET and POST return 429 without DB writes', async () => {
  const limiter = { limit: async () => ({ success: false }) };
  for (const request of [new Request(api + '/analytics/summary'), post('/analytics/view', {})]) {
    const response = await worker.fetch(request, env({ READ_LIMITER: limiter, WRITE_LIMITER: limiter }));
    assert.equal(response.status, 429);
    assert.equal(response.headers.get('Retry-After'), '60');
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
  }
});

test('rejects non-object, invalid JSON, invalid visitor ID and oversized body', async () => {
  for (const body of ['null', '[]', '{', { visitorId: 5 }, { visitorId: 'x'.repeat(129) }, { path: 12 }]) {
    assert.equal((await worker.fetch(post('/analytics/view', body), env())).status, 400);
  }
  assert.equal((await worker.fetch(post('/analytics/view', { visitorId: 'x'.repeat(5000) }), env())).status, 413);
  assert.equal((await worker.fetch(post('/analytics/view', {}, { 'Content-Type': 'text/plain' }), env())).status, 415);
  assert.equal((await worker.fetch(post('/metrics/article', { action: 'like', visitorId: 'a', liked: 'true' }), env())).status, 400);
});

test('analytics view uses a single atomic D1 batch with two bound statements', async () => {
  let batches = 0;
  const DB = {
    prepare(sql) { return { sql, bind(...values) { return { sql, values }; } }; },
    async batch(statements) {
      batches++;
      assert.equal(statements.length, 2);
      assert.match(statements[0].sql, /INSERT INTO analytics_hourly/);
      assert.match(statements[1].sql, /INSERT OR IGNORE INTO analytics_hourly_visitors/);
      assert.equal(statements[0].values[1], '/');
      assert.equal(statements[1].values[1], 'visitor');
      return [{ success: true }, { success: true }];
    },
  };
  const response = await worker.fetch(post('/analytics/view', { path: '/', visitorId: 'visitor' }), env({ DB }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.equal(batches, 1);
});

test('database failures are sanitized and retain CORS', async () => {
  const response = await worker.fetch(new Request(api + '/analytics/summary', { headers: { Origin: origin } }), env());
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: 'Internal server error' });
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
});

function sqliteFixture(t, beforeRun = async () => {}) {
  const database = new DatabaseSync(':memory:');
  t.after(() => database.close());
  database.exec(readFileSync(new URL('../worker/migrations/0001_init.sql', import.meta.url), 'utf8'));
  return {
    prepare(sql) {
      const query = database.prepare(sql);
      return {
        bind(...values) {
          const bindings = Object.fromEntries(values.map((value, index) => [`?${index + 1}`, value]));
          return {
            first: async () => query.get(bindings) ?? null,
            run: async () => {
              await beforeRun(sql);
              return { meta: query.run(bindings) };
            },
          };
        },
      };
    },
  };
}

test('legacy aggregate import should preserve a visitor unlike', {
  todo: 'Needs an audited per-post import boundary before rollout',
}, async (t) => {
  const legacy = new Map([
    ['metrics:article:likes', '7'],
    ['visitor:article:fixture-visitor:liked', '1'],
  ]);
  const workerEnv = env({
    DB: sqliteFixture(t),
    LEGACY_METRICS: { get: async (key) => legacy.get(key) ?? null },
  });
  const makeLike = (liked) => post('/metrics/article', { action: 'like', visitorId: 'fixture-visitor', liked });

  const response = await worker.fetch(makeLike(false), workerEnv);
  assert.equal(response.status, 200);
  const current = await response.json();
  assert.equal(current.liked, false);
  assert.equal(current.likes, 6);
});

test('concurrent like and unlike should keep visitor state and aggregate aligned', {
  todo: 'Needs an atomic state and aggregate write',
}, async (t) => {
  const incrementReached = Promise.withResolvers();
  const releaseIncrement = Promise.withResolvers();
  const DB = sqliteFixture(t, async (sql) => {
    if (!sql.includes('INSERT INTO post_metrics (post_id, likes)')) return;
    incrementReached.resolve();
    await releaseIncrement.promise;
  });
  const workerEnv = env({ DB });
  const makeLike = (liked) => post('/metrics/article', { action: 'like', visitorId: 'fixture-visitor', liked });

  const like = worker.fetch(makeLike(true), workerEnv);
  try {
    await Promise.race([incrementReached.promise, like]);
    assert.equal((await worker.fetch(makeLike(false), workerEnv)).status, 200);
  } finally {
    releaseIncrement.resolve();
    await like;
  }

  const response = await worker.fetch(new Request(api + '/metrics/article?visitorId=fixture-visitor'), workerEnv);
  assert.equal(response.status, 200);
  const current = await response.json();
  assert.equal(current.liked, false);
  assert.equal(current.likes, 0);
});
