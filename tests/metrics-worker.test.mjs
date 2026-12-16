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

function sqliteFixture(t, { beforeWrite, insideBatch } = {}) {
  const database = new DatabaseSync(':memory:');
  t.after(() => database.close());
  database.exec(readFileSync(new URL('../worker/migrations/0001_init.sql', import.meta.url), 'utf8'));
  return {
    prepare(sql) {
      const query = database.prepare(sql);
      return {
        bind(...values) {
          const bindings = Object.fromEntries(values.map((value, index) => [`?${index + 1}`, value]));
          const execute = () => ({ success: true, meta: query.run(bindings) });
          return {
            sql,
            values,
            execute,
            first: async () => query.get(bindings) ?? null,
            all: async () => ({ success: true, results: query.all(bindings) }),
            async run() {
              await beforeWrite?.(sql, values);
              return execute();
            },
          };
        },
      };
    },
    async batch(statements) {
      await beforeWrite?.(statements[0].sql, statements[0].values);
      database.exec('BEGIN');
      try {
        const results = statements.map((statement, index) => {
          insideBatch?.(index);
          return statement.execute();
        });
        database.exec('COMMIT');
        return results;
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

const visitorId = 'fixture-visitor';
const article = '/metrics/article';
const makeLike = (liked, visitor = visitorId) => post(article, { action: 'like', visitorId: visitor, liked });
async function articleState(workerEnv, visitor = visitorId) {
  const response = await worker.fetch(new Request(api + article + '?visitorId=' + visitor), workerEnv);
  assert.equal(response.status, 200);
  return response.json();
}

test('legacy import preserves an unlike and skips KV once rows are canonical', async (t) => {
  const values = new Map([
    ['metrics:article:likes', '7'],
    ['metrics:article:views', '19'],
    ['metrics:article:shares', '2'],
    ['visitor:article:fixture-visitor:liked', '1'],
  ]);
  const lookups = [];
  const workerEnv = env({
    DB: sqliteFixture(t),
    LEGACY_METRICS: { get: async (key) => {
      lookups.push(key);
      return values.get(key) ?? null;
    } },
  });

  const response = await worker.fetch(makeLike(false), workerEnv);
  assert.equal(response.status, 200);
  const expected = { views: 19, likes: 6, shares: 2, liked: false };
  assert.deepEqual(await response.json(), expected);
  assert.equal(lookups.length, 5);
  values.set('metrics:article:likes', '100');
  assert.deepEqual(await articleState(workerEnv), expected);
  assert.deepEqual(await (await worker.fetch(makeLike(false), workerEnv)).json(), expected);
  assert.equal(lookups.length, 5);
  assert.equal(values.get('visitor:article:fixture-visitor:liked'), '1');
});

test('concurrent like and unlike keep visitor state and aggregate aligned', async (t) => {
  const incrementReached = Promise.withResolvers();
  const releaseIncrement = Promise.withResolvers();
  const DB = sqliteFixture(t, {
    async beforeWrite(sql, values) {
      if (!sql.includes('INSERT INTO post_metrics (post_id, likes)') || values.at(-1) !== 1) return;
      incrementReached.resolve();
      await releaseIncrement.promise;
    },
  });
  const workerEnv = env({ DB });

  const like = worker.fetch(makeLike(true), workerEnv);
  try {
    await Promise.race([incrementReached.promise, like]);
    assert.equal((await worker.fetch(makeLike(false), workerEnv)).status, 200);
  } finally {
    releaseIncrement.resolve();
  }
  assert.equal((await like).status, 200);

  // The unlike batch finished before the delayed like batch began.
  assert.deepEqual(await articleState(workerEnv), { views: 0, likes: 1, shares: 0, liked: true });
});

test('explicit likes and unique article views remain idempotent under concurrent retries', async (t) => {
  const workerEnv = env({ DB: sqliteFixture(t) });
  const view = () => post(article, { action: 'view', visitorId });
  const operations = Array.from({ length: 5 }, () => [makeLike(true), view()]).flat();
  const responses = await Promise.all(operations.map((request) => worker.fetch(request, workerEnv)));
  assert(responses.every((response) => response.status === 200));
  assert.deepEqual(await articleState(workerEnv), { views: 1, likes: 1, shares: 0, liked: true });

  const summary = await worker.fetch(new Request(api + '/analytics/summary'), workerEnv);
  const analytics = await summary.json();
  assert.equal(analytics.pageviews, 5);
  assert.equal(analytics.visitors, 1);
  assert.equal(analytics.last24Hours.length, 24);

  const toggle = () => post(article, { action: 'like', visitorId });
  await Promise.all([worker.fetch(toggle(), workerEnv), worker.fetch(toggle(), workerEnv)]);
  assert.deepEqual(await articleState(workerEnv), { views: 1, likes: 1, shares: 0, liked: true });
});

test('failure updating visitor state rolls back the corresponding like delta', async (t) => {
  const workerEnv = env({
    DB: sqliteFixture(t, {
      insideBatch(index) {
        if (index === 1) throw new Error('fixture failure after aggregate SQL');
      },
    }),
  });
  assert.equal((await worker.fetch(makeLike(true), workerEnv)).status, 500);
  assert.deepEqual(await articleState(workerEnv), { views: 0, likes: 0, shares: 0, liked: false });
});

test('supports optional /api prefix for same-origin zone routing', async (t) => {
  const workerEnv = env({ DB: sqliteFixture(t) });
  const write = await worker.fetch(post('/api/metrics/same-origin-post', { action: 'view', visitorId }), workerEnv);
  assert.equal(write.status, 200);
  assert.deepEqual(await write.json(), { views: 1, likes: 0, shares: 0, liked: false });

  const summary = await worker.fetch(new Request(api + '/api/analytics/summary', { headers: { Origin: origin } }), workerEnv);
  assert.equal(summary.status, 200);
  const body = await summary.json();
  assert.equal(body.pageviews, 1);
  assert.equal(body.visitors, 1);
  assert.equal(body.last24Hours.length, 24);
});

test('GET /stats/github returns normalized repository stars and falls back when GitHub rate-limits', async () => {
  const previousFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (url) => {
    calls++;
    if (String(url).includes('api.github.com')) {
      return new Response('rate limited', { status: 403 });
    }
    assert.match(String(url), /img\.shields\.io\/github\/stars\/nabilrn\/nabilrn\.github\.io\.json/);
    return new Response(JSON.stringify({ value: '1.2k' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  try {
    const res = await worker.fetch(new Request(api + '/stats/github', { headers: { Origin: origin } }), env());
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.repo, 'nabilrn/nabilrn.github.io');
    assert.equal(data.stars, 1200);
    assert.equal(calls, 2);
    assert.equal(typeof data.updatedAt, 'string');
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test('scheduled retention prunes analytics rows older than 90 days while keeping recent buckets and writing R2 backup', async (t) => {
  const DB = sqliteFixture(t);
  const stored = new Map();
  const ASSETS_BUCKET = {
    async head(key) { return stored.has(key) ? { key, size: stored.get(key).length } : null; },
    async put(key, value) { stored.set(key, String(value)); },
  };
  const workerEnv = env({ DB, ASSETS_BUCKET });
  await DB.batch([
    DB.prepare("INSERT INTO post_metrics (post_id, views, likes, shares) VALUES ('linux', 12, 3, 2)").bind(),
    DB.prepare("INSERT INTO analytics_hourly (hour, path, views) VALUES ('2025-01-01T00', '/', 9)").bind(),
    DB.prepare("INSERT INTO analytics_hourly_visitors (hour, visitor_id) VALUES ('2025-01-01T00', 'old-v')").bind(),
    DB.prepare("INSERT INTO analytics_hourly (hour, path, views) VALUES ('2026-12-16T07', '/', 3)").bind(),
    DB.prepare("INSERT INTO analytics_hourly_visitors (hour, visitor_id) VALUES ('2026-12-16T07', 'new-v')").bind(),
  ]);

  await worker.scheduled({ scheduledTime: Date.UTC(2026, 11, 16, 3, 0, 0), cron: '0 3 * * *' }, workerEnv);

  const remainingHours = await DB.prepare('SELECT hour, views FROM analytics_hourly ORDER BY hour').bind().all();
  const remainingVisitors = await DB.prepare('SELECT hour, visitor_id FROM analytics_hourly_visitors ORDER BY hour').bind().all();
  assert.deepEqual(remainingHours.results.map((row) => ({ ...row })), [{ hour: '2026-12-16T07', views: 3 }]);
  assert.deepEqual(remainingVisitors.results.map((row) => ({ ...row })), [{ hour: '2026-12-16T07', visitor_id: 'new-v' }]);
  assert.ok(stored.has('backups/d1-2026-12-16.json'));
  assert.ok(stored.has('backups/latest.json'));
  const backup = JSON.parse(stored.get('backups/d1-2026-12-16.json'));
  assert.equal(backup.postMetrics.length, 1);
  assert.equal(backup.postMetrics[0].post_id, 'linux');
});

test('GET /analytics/summary supports 7d/30d time-series, offset, date drill-down, and rejects invalid params', async (t) => {
  const DB = sqliteFixture(t);
  const workerEnv = env({ DB });
  const now = new Date();
  const dayOffset = (daysAgo) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysAgo));
    return d.toISOString().slice(0, 10);
  };
  const d1 = dayOffset(1);
  const d3 = dayOffset(3);
  await DB.batch([
    DB.prepare('INSERT INTO analytics_hourly (hour, path, views) VALUES (?1, ?2, ?3)').bind(`${d1}T10`, '/', 4),
    DB.prepare('INSERT INTO analytics_hourly (hour, path, views) VALUES (?1, ?2, ?3)').bind(`${d1}T14`, '/blog/', 6),
    DB.prepare('INSERT INTO analytics_hourly_visitors (hour, visitor_id) VALUES (?1, ?2)').bind(`${d1}T10`, 'v1'),
    DB.prepare('INSERT INTO analytics_hourly_visitors (hour, visitor_id) VALUES (?1, ?2)').bind(`${d1}T14`, 'v2'),
    DB.prepare('INSERT INTO analytics_hourly (hour, path, views) VALUES (?1, ?2, ?3)').bind(`${d3}T08`, '/', 5),
    DB.prepare('INSERT INTO analytics_hourly_visitors (hour, visitor_id) VALUES (?1, ?2)').bind(`${d3}T08`, 'v1'),
  ]);

  const res7d = await worker.fetch(new Request(api + '/api/analytics/summary?range=7d'), workerEnv);
  assert.equal(res7d.status, 200);
  const data7d = await res7d.json();
  assert.equal(data7d.range, '7d');
  assert.equal(data7d.granularity, 'day');
  assert.equal(data7d.series.length, 7);
  assert.equal(data7d.pageviews, 15);
  assert.equal(data7d.visitors, 2);
  assert.equal(data7d.topPage.path, '/');
  assert.equal(data7d.hasOlder, true);
  assert.equal(data7d.hasNewer, false);

  const resDay = await worker.fetch(new Request(api + `/api/analytics/summary?date=${d1}`), workerEnv);
  assert.equal(resDay.status, 200);
  const dataDay = await resDay.json();
  assert.equal(dataDay.granularity, 'hour');
  assert.equal(dataDay.date, d1);
  assert.equal(dataDay.series.length, 24);
  assert.equal(dataDay.last24Hours.length, 24);
  assert.equal(dataDay.pageviews, 10);
  assert.equal(dataDay.visitors, 2);
  assert.equal(dataDay.topPage.path, '/blog/');

  assert.equal((await worker.fetch(new Request(api + '/analytics/summary?range=99d'), workerEnv)).status, 400);
  assert.equal((await worker.fetch(new Request(api + '/analytics/summary?offset=-1'), workerEnv)).status, 400);
  assert.equal((await worker.fetch(new Request(api + '/analytics/summary?date=2020-01-01'), workerEnv)).status, 400);
});

test('GET /api/health reports D1 and R2 storage status', async (t) => {
  const DB = sqliteFixture(t);
  const ASSETS_BUCKET = {
    async head(key) { return key === 'audio/2_23_AM.mp3' ? { key, size: 7840430 } : null; },
    async put() {},
  };
  const res = await worker.fetch(new Request(api + '/api/health'), env({ DB, ASSETS_BUCKET }));
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.storage.d1, true);
  assert.equal(data.storage.r2, true);
  assert.equal(data.storage.r2AudioBytes, 7840430);
});
