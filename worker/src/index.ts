type D1Result<T = Record<string, unknown>> = {
  results?: T[];
  success: boolean;
};

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<D1Result[]>;
  withSession?(constraintOrBookmark?: string): D1Database;
}

interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

interface LegacyKVNamespace {
  get(key: string): Promise<string | null>;
}

interface R2PutOptions {
  httpMetadata?: {
    contentType?: string;
    cacheControl?: string;
  };
}

interface R2ObjectHead {
  key: string;
  size: number;
  etag?: string;
}

interface R2Bucket {
  head(key: string): Promise<R2ObjectHead | null>;
  put(key: string, value: ReadableStream | ArrayBuffer | ArrayBufferView | string | Blob, options?: R2PutOptions): Promise<unknown>;
}

interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

interface ScheduledController {
  scheduledTime: number;
  cron: string;
}

type ExportedHandler<TEnv> = {
  fetch(request: Request, env: TEnv, ctx?: WorkerExecutionContext): Response | Promise<Response>;
  scheduled?(controller: ScheduledController, env: TEnv, ctx?: WorkerExecutionContext): void | Promise<void>;
};

export interface Env {
  DB: D1Database;
  READ_LIMITER: RateLimiter;
  WRITE_LIMITER: RateLimiter;
  LEGACY_METRICS?: LegacyKVNamespace;
  ASSETS_BUCKET?: R2Bucket;
  ALLOWED_ORIGIN?: string;
  GITHUB_REPO?: string;
  GITHUB_TOKEN?: string;
}

type HourViewsRow = {
  hour: string;
  views: number;
};

type HourVisitorsRow = {
  hour: string;
  visitors: number;
};

type DayViewsRow = {
  day: string;
  views: number;
};

type DayVisitorsRow = {
  day: string;
  visitors: number;
};

type VisitorCountRow = {
  visitors: number;
};

type TopPageRow = {
  path: string;
  views: number;
};

type PostMetricsSnapshotRow = {
  post_id: string;
  views: number;
  likes: number;
  shares: number;
  updated_at: string;
};

type AnalyticsRange = '24h' | '7d' | '14d' | '30d';

const VALID_RANGES: Record<AnalyticsRange, number> = {
  '24h': 1,
  '7d': 7,
  '14d': 14,
  '30d': 30,
};

const ROLLING_HOURS = 24;
const MAX_BODY_BYTES = 4096;
const ANALYTICS_RETENTION_DAYS = 90;
const SUMMARY_CACHE_TTL_SECONDS = 30;
const HISTORICAL_SUMMARY_CACHE_TTL_SECONDS = 300;
const GITHUB_CACHE_TTL_SECONDS = 3600;
const SUMMARY_CACHE_PREFIX = 'https://cache.internal/portfolio-metrics/analytics-summary';
const DEFAULT_GITHUB_REPO = 'nabilrn/nabilrn.github.io';

function normalizeRoutePath(pathname: string) {
  return pathname.replace(/^\/api(?=\/|$)/, '') || '/';
}

function defaultCache(): Cache | null {
  try {
    const cacheStorage = (globalThis as unknown as { caches?: { default?: Cache } }).caches;
    return cacheStorage?.default ?? null;
  } catch {
    return null;
  }
}

function readOnlyDb(db: D1Database): D1Database {
  return typeof db.withSession === 'function' ? db.withSession('first-unconstrained') : db;
}

function scheduleWork(ctx: WorkerExecutionContext | undefined, work: Promise<unknown>) {
  const safe = work.catch(() => undefined);
  if (ctx) ctx.waitUntil(safe);
}

function allowedOrigins(env: Env) {
  return (env.ALLOWED_ORIGIN ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function isAllowedOrigin(request: Request, env: Env) {
  const origin = request.headers.get('Origin');
  if (!origin) return false;
  const allowed = allowedOrigins(env);
  return allowed.includes('*') || allowed.includes(origin);
}

function corsHeaders(request: Request, env: Env, existing?: HeadersInit) {
  const headers = new Headers(existing);
  const origin = request.headers.get('Origin');
  const allowed = allowedOrigins(env);
  headers.set('Vary', 'Origin');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Cache-Control', 'no-store');

  if (allowed.includes('*')) {
    headers.set('Access-Control-Allow-Origin', '*');
  } else if (origin && allowed.includes(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);

  }

  headers.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type');
  headers.set('Access-Control-Max-Age', '600');
  headers.set('Access-Control-Expose-Headers', 'Retry-After');
  return headers;
}

const json = (request: Request, env: Env, data: unknown, init: ResponseInit = {}) => {
  const headers = corsHeaders(request, env, init.headers);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify(data), { ...init, headers });
};

function badRequest(request: Request, env: Env, message: string) {
  return json(request, env, { error: message }, { status: 400 });
}

class PayloadError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  const contentType = request.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase();
  if (contentType !== 'application/json') throw new PayloadError('Expected application/json.', 415);
  const declared = Number(request.headers.get('Content-Length') ?? 0);
  if (declared > MAX_BODY_BYTES) throw new PayloadError('Payload too large.', 413);
  if (!request.body) throw new PayloadError('Missing JSON payload.', 400);
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let raw = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new PayloadError('Payload too large.', 413);
      }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
  } finally {
    reader.releaseLock();
  }
  let value: unknown;
  try { value = JSON.parse(raw); }
  catch { throw new PayloadError('Invalid JSON payload.', 400); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new PayloadError('Expected a JSON object.', 400);
  }
  return value as Record<string, unknown>;
}

function extractPostId(pathname: string) {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length !== 2 || parts[0] !== 'metrics') return null;
  let postId: string;
  try { postId = decodeURIComponent(parts[1] ?? ''); } catch { return null; }
  return /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,159}$/.test(postId) ? postId : null;
}

function normalizePath(input?: string) {
  if (!input) return '/';
  let path = input.trim().split('?')[0]?.split('#')[0] ?? '/';
  if (!path.startsWith('/')) path = `/${path}`;
  path = path.replace(/\/{2,}/g, '/');
  if (path.length > 1 && !path.endsWith('/')) path = `${path}/`;
  return path.slice(0, 180) || '/';
}

function normalizeVisitorId(input?: unknown) {
  if (typeof input !== 'string') return null;
  const visitorId = input.trim();
  if (!visitorId || visitorId.length > 128) return null;
  return visitorId;
}

function utcHourKey(date = new Date()) {
  return date.toISOString().slice(0, 13);
}

function utcDayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function utcHourStart(hour: string) {
  return `${hour}:00:00.000Z`;
}

function utcDayStart(day: string) {
  return `${day}T00:00:00.000Z`;
}

function addUtcDays(date: Date, days: number) {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function rollingHours(now = new Date()) {
  const currentHour = new Date(now.getTime());
  currentHour.setUTCMinutes(0, 0, 0);
  return Array.from({ length: ROLLING_HOURS }, (_, index) => {
    const date = new Date(currentHour);
    date.setUTCHours(date.getUTCHours() - (ROLLING_HOURS - 1 - index));
    return utcHourKey(date);
  });
}

function calendarDayHours(dayKey: string) {
  return Array.from({ length: 24 }, (_, hour) => `${dayKey}T${String(hour).padStart(2, '0')}`);
}

function calendarDayRange(endDay: Date, count: number) {
  const normalizedEnd = new Date(Date.UTC(endDay.getUTCFullYear(), endDay.getUTCMonth(), endDay.getUTCDate()));
  return Array.from({ length: count }, (_, index) =>
    utcDayKey(addUtcDays(normalizedEnd, -(count - 1 - index))),
  );
}

type SummaryQuery = {
  range: AnalyticsRange;
  offset: number;
  date?: string;
};

function parseSummaryQuery(url: URL, now = new Date()): SummaryQuery | { error: string } {
  const rawDate = url.searchParams.get('date')?.trim();
  const rawRange = url.searchParams.get('range')?.trim() || '24h';
  const rawOffset = url.searchParams.get('offset')?.trim();

  if (rawDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      return { error: 'Invalid date parameter. Expected YYYY-MM-DD.' };
    }
    const parsed = new Date(`${rawDate}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime()) || utcDayKey(parsed) !== rawDate) {
      return { error: 'Invalid calendar date.' };
    }
    const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const diffDays = Math.round((todayUtc.getTime() - parsed.getTime()) / 86_400_000);
    if (diffDays < 0 || diffDays >= ANALYTICS_RETENTION_DAYS) {
      return { error: 'Date is outside the 90-day analytics window.' };
    }
    return { range: '24h', offset: diffDays, date: rawDate };
  }

  if (!Object.prototype.hasOwnProperty.call(VALID_RANGES, rawRange)) {
    return { error: 'Invalid range parameter. Expected 24h, 7d, 14d, or 30d.' };
  }
  const range = rawRange as AnalyticsRange;

  let offset = 0;
  if (rawOffset !== undefined && rawOffset !== '') {
    if (!/^\d{1,2}$/.test(rawOffset)) {
      return { error: 'Invalid offset parameter.' };
    }
    offset = Number(rawOffset);
  }

  const windowDays = VALID_RANGES[range];
  const maxOffset = Math.max(0, Math.floor((ANALYTICS_RETENTION_DAYS - 1) / windowDays));
  if (offset < 0 || offset > maxOffset) {
    return { error: 'Offset is outside the 90-day analytics window.' };
  }

  return { range, offset };
}

type EngagementRow = {
  views: number | null;
  likes: number | null;
  shares: number | null;
  liked: number | null;
};

async function readEngagementState(db: D1Database, postId: string, visitorId?: string) {
  const state = await db.prepare(`
    SELECT metrics.views, metrics.likes, metrics.shares, state.liked
    FROM (SELECT ?1 AS post_id) AS post
    LEFT JOIN post_metrics AS metrics ON metrics.post_id = post.post_id
    LEFT JOIN visitor_post_state AS state
      ON state.post_id = post.post_id AND state.visitor_id = ?2
  `).bind(postId, visitorId ?? null).first<EngagementRow>();

  return state ?? { views: null, likes: null, shares: null, liked: null };
}

function formatEngagementState(state: EngagementRow, visitorId?: string) {
  const metrics = { views: state.views ?? 0, likes: state.likes ?? 0, shares: state.shares ?? 0 };
  return visitorId ? { ...metrics, liked: Boolean(state.liked) } : metrics;
}

async function importLegacyPost(db: D1Database, legacy: LegacyKVNamespace, postId: string) {
  const [views, likes, shares] = (await Promise.all([
    legacy.get(`metrics:${postId}:views`),
    legacy.get(`metrics:${postId}:likes`),
    legacy.get(`metrics:${postId}:shares`),
  ])).map((value) => {
    const count = Number(value);
    return Number.isSafeInteger(count) && count > 0 ? count : 0;
  });
  if (!views && !likes && !shares) return false;

  // Canonical rows may contain historical increments and decrements. Only seed
  // a missing row, including if another request inserted it during the KV reads.
  await db.prepare(`
    INSERT OR IGNORE INTO post_metrics (post_id, views, likes, shares)
    VALUES (?1, ?2, ?3, ?4)
  `).bind(postId, views, likes, shares).run();
  return true;
}

async function importLegacyVisitor(db: D1Database, legacy: LegacyKVNamespace, postId: string, visitorId: string) {
  const [viewed, liked] = await Promise.all([
    legacy.get(`visitor:${postId}:${visitorId}:viewed`),
    legacy.get(`visitor:${postId}:${visitorId}:liked`),
  ]);
  if (!viewed && !liked) return false;

  await db.prepare(`
    INSERT OR IGNORE INTO visitor_post_state (post_id, visitor_id, viewed, liked)
    VALUES (?1, ?2, ?3, ?4)
  `).bind(postId, visitorId, Number(Boolean(viewed)), Number(Boolean(liked))).run();
  return true;
}

async function importMissingLegacyState(
  env: Env,
  state: EngagementRow,
  postId: string,
  visitorId?: string,
) {
  const legacy = env.LEGACY_METRICS;
  if (!legacy) return false;
  const [postImported, visitorImported] = await Promise.all([
    state.views === null && importLegacyPost(env.DB, legacy, postId),
    visitorId && state.liked === null && importLegacyVisitor(env.DB, legacy, postId, visitorId),
  ]);
  return Boolean(postImported || visitorImported);
}

function siteViewStatements(db: D1Database, path: string, visitorId: string) {
  const hour = utcHourKey();
  return [
    db.prepare(`
      INSERT INTO analytics_hourly (hour, path, views)
      VALUES (?1, ?2, 1)
      ON CONFLICT(hour, path) DO UPDATE SET views = analytics_hourly.views + 1
    `).bind(hour, path),
    db.prepare(`
      INSERT OR IGNORE INTO analytics_hourly_visitors (hour, visitor_id)
      VALUES (?1, ?2)
    `).bind(hour, visitorId),
  ];
}

async function getAnalyticsSummary(
  db: D1Database,
  query: SummaryQuery = { range: '24h', offset: 0 },
  now = new Date(),
) {
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  if (query.range === '24h') {
    const isRolling = query.offset === 0 && !query.date;
    const selectedDay = query.date ?? utcDayKey(addUtcDays(todayUtc, -query.offset));
    const hours = isRolling ? rollingHours(now) : calendarDayHours(selectedDay);
    const startHour = hours[0] ?? utcHourKey(now);
    const endHour = hours.at(-1) ?? utcHourKey(now);

    const [viewsResult, visitorsResult, uniqueVisitorRow, topPageRow] = await Promise.all([
      db
        .prepare(`
          SELECT hour, SUM(views) AS views
          FROM analytics_hourly
          WHERE hour BETWEEN ?1 AND ?2
          GROUP BY hour
          ORDER BY hour ASC
        `)
        .bind(startHour, endHour)
        .all<HourViewsRow>(),
      db
        .prepare(`
          SELECT hour, COUNT(*) AS visitors
          FROM analytics_hourly_visitors
          WHERE hour BETWEEN ?1 AND ?2
          GROUP BY hour
          ORDER BY hour ASC
        `)
        .bind(startHour, endHour)
        .all<HourVisitorsRow>(),
      db
        .prepare(`
          SELECT COUNT(DISTINCT visitor_id) AS visitors
          FROM analytics_hourly_visitors
          WHERE hour BETWEEN ?1 AND ?2
        `)
        .bind(startHour, endHour)
        .first<VisitorCountRow>(),
      db
        .prepare(`
          SELECT path, SUM(views) AS views
          FROM analytics_hourly
          WHERE hour BETWEEN ?1 AND ?2
          GROUP BY path
          ORDER BY views DESC, path ASC
          LIMIT 1
        `)
        .bind(startHour, endHour)
        .first<TopPageRow>(),
    ]);

    const viewsByHour = new Map(
      (viewsResult.results ?? []).map((row) => [row.hour, Number(row.views ?? 0)]),
    );
    const visitorsByHour = new Map(
      (visitorsResult.results ?? []).map((row) => [row.hour, Number(row.visitors ?? 0)]),
    );

    const last24Hours = hours.map((hour) => ({
      hour: utcHourStart(hour),
      views: viewsByHour.get(hour) ?? 0,
      visitors: visitorsByHour.get(hour) ?? 0,
    }));
    const pageviews = last24Hours.reduce((sum, point) => sum + point.views, 0);

    return {
      generatedAt: now.toISOString(),
      range: '24h' as const,
      granularity: 'hour' as const,
      offset: query.offset,
      ...(isRolling ? {} : { date: selectedDay }),
      start: last24Hours[0]?.hour ?? now.toISOString(),
      end: last24Hours.at(-1)?.hour ?? now.toISOString(),
      hasOlder: query.offset + 1 < ANALYTICS_RETENTION_DAYS,
      hasNewer: !isRolling,
      visitors: Number(uniqueVisitorRow?.visitors ?? 0),
      pageviews,
      topPage: topPageRow
        ? { path: topPageRow.path, views: Number(topPageRow.views ?? 0) }
        : { path: '/', views: 0 },
      series: last24Hours.map((point) => ({
        bucket: point.hour,
        views: point.views,
        visitors: point.visitors,
      })),
      last24Hours,
    };
  }

  const windowDays = VALID_RANGES[query.range];
  const endDate = addUtcDays(todayUtc, -(query.offset * windowDays));
  const days = calendarDayRange(endDate, windowDays);
  const startDay = days[0] ?? utcDayKey(todayUtc);
  const endDay = days.at(-1) ?? utcDayKey(todayUtc);
  const startHour = `${startDay}T00`;
  const endHour = `${endDay}T23`;

  const [viewsResult, visitorsResult, uniqueVisitorRow, topPageRow] = await Promise.all([
    db
      .prepare(`
        SELECT substr(hour, 1, 10) AS day, SUM(views) AS views
        FROM analytics_hourly
        WHERE hour BETWEEN ?1 AND ?2
        GROUP BY day
        ORDER BY day ASC
      `)
      .bind(startHour, endHour)
      .all<DayViewsRow>(),
    db
      .prepare(`
        SELECT substr(hour, 1, 10) AS day, COUNT(DISTINCT visitor_id) AS visitors
        FROM analytics_hourly_visitors
        WHERE hour BETWEEN ?1 AND ?2
        GROUP BY day
        ORDER BY day ASC
      `)
      .bind(startHour, endHour)
      .all<DayVisitorsRow>(),
    db
      .prepare(`
        SELECT COUNT(DISTINCT visitor_id) AS visitors
        FROM analytics_hourly_visitors
        WHERE hour BETWEEN ?1 AND ?2
      `)
      .bind(startHour, endHour)
      .first<VisitorCountRow>(),
    db
      .prepare(`
        SELECT path, SUM(views) AS views
        FROM analytics_hourly
        WHERE hour BETWEEN ?1 AND ?2
        GROUP BY path
        ORDER BY views DESC, path ASC
        LIMIT 1
      `)
      .bind(startHour, endHour)
      .first<TopPageRow>(),
  ]);

  const viewsByDay = new Map(
    (viewsResult.results ?? []).map((row) => [row.day, Number(row.views ?? 0)]),
  );
  const visitorsByDay = new Map(
    (visitorsResult.results ?? []).map((row) => [row.day, Number(row.visitors ?? 0)]),
  );

  const series = days.map((day) => ({
    bucket: day,
    views: viewsByDay.get(day) ?? 0,
    visitors: visitorsByDay.get(day) ?? 0,
  }));
  const pageviews = series.reduce((sum, point) => sum + point.views, 0);
  const maxOffset = Math.max(0, Math.floor((ANALYTICS_RETENTION_DAYS - 1) / windowDays));

  return {
    generatedAt: now.toISOString(),
    range: query.range,
    granularity: 'day' as const,
    offset: query.offset,
    start: utcDayStart(startDay),
    end: utcDayStart(endDay),
    hasOlder: query.offset < maxOffset,
    hasNewer: query.offset > 0,
    visitors: Number(uniqueVisitorRow?.visitors ?? 0),
    pageviews,
    topPage: topPageRow
      ? { path: topPageRow.path, views: Number(topPageRow.views ?? 0) }
      : { path: '/', views: 0 },
    series,
  };
}

async function registerArticleView(db: D1Database, postId: string, visitorId: string) {
  await db.batch([
    db.prepare(`
      INSERT INTO post_metrics (post_id, views)
      SELECT ?1, 1
      WHERE NOT EXISTS (
        SELECT 1 FROM visitor_post_state WHERE post_id = ?1 AND visitor_id = ?2 AND viewed = 1
      )
      ON CONFLICT(post_id) DO UPDATE SET
        views = post_metrics.views + 1,
        updated_at = CURRENT_TIMESTAMP
    `).bind(postId, visitorId),
    db.prepare(`
      INSERT INTO visitor_post_state (post_id, visitor_id, viewed)
      VALUES (?1, ?2, 1)
      ON CONFLICT(post_id, visitor_id) DO UPDATE SET
        viewed = 1,
        updated_at = CURRENT_TIMESTAMP
      WHERE visitor_post_state.viewed = 0
    `).bind(postId, visitorId),
    ...siteViewStatements(db, `/blog/${postId}/`, visitorId),
  ]);
}

async function setLikeState(db: D1Database, postId: string, visitorId: string, requestedLiked?: boolean) {
  const oldLiked = 'COALESCE((SELECT liked FROM visitor_post_state WHERE post_id = ?1 AND visitor_id = ?2), 0)';
  const liked = requestedLiked === undefined ? null : Number(requestedLiked);

  // A D1 batch runs sequentially in one transaction. Both statements derive
  // the desired state from the same pre-update visitor row.
  await db.batch([
    db.prepare(`
      WITH previous(liked) AS (SELECT ${oldLiked})
      INSERT INTO post_metrics (post_id, likes)
      SELECT ?1, COALESCE(?3, 1 - liked)
      FROM previous
      WHERE liked <> COALESCE(?3, 1 - liked)
      ON CONFLICT(post_id) DO UPDATE SET
        likes = MAX(0, post_metrics.likes + 2 * excluded.likes - 1),
        updated_at = CURRENT_TIMESTAMP
    `).bind(postId, visitorId, liked),
    db.prepare(`
      INSERT INTO visitor_post_state (post_id, visitor_id, liked)
      VALUES (?1, ?2, COALESCE(?3, 1 - ${oldLiked}))
      ON CONFLICT(post_id, visitor_id) DO UPDATE SET
        liked = excluded.liked,
        updated_at = CURRENT_TIMESTAMP
      WHERE visitor_post_state.liked <> excluded.liked
    `).bind(postId, visitorId, liked),
  ]);
}

function summaryCacheKey(query: SummaryQuery) {
  return query.date
    ? `${SUMMARY_CACHE_PREFIX}?date=${encodeURIComponent(query.date)}`
    : `${SUMMARY_CACHE_PREFIX}?range=${query.range}&offset=${query.offset}`;
}

async function getCachedAnalyticsSummary(
  request: Request,
  env: Env,
  query: SummaryQuery,
  ctx?: WorkerExecutionContext,
): Promise<Response> {
  const key = summaryCacheKey(query);
  const ttl = query.offset === 0 && !query.date
    ? SUMMARY_CACHE_TTL_SECONDS
    : HISTORICAL_SUMMARY_CACHE_TTL_SECONDS;
  const cache = defaultCache();
  if (cache) {
    const cached = await cache.match(key);
    if (cached) {
      return json(request, env, await cached.json(), { headers: { 'X-Cache': 'HIT' } });
    }
  }

  const summary = await getAnalyticsSummary(readOnlyDb(env.DB), query);
  if (cache) {
    const entry = new Response(JSON.stringify(summary), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': `public, max-age=${ttl}`,
      },
    });
    scheduleWork(ctx, cache.put(key, entry));
  }
  return json(request, env, summary, { headers: { 'X-Cache': 'MISS' } });
}

function invalidateSummaryCache(ctx?: WorkerExecutionContext) {
  const cache = defaultCache();
  if (!cache) return;
  const liveKeys: SummaryQuery[] = [
    { range: '24h', offset: 0 },
    { range: '7d', offset: 0 },
    { range: '14d', offset: 0 },
    { range: '30d', offset: 0 },
  ];
  scheduleWork(ctx, Promise.all(liveKeys.map((query) => cache.delete(summaryCacheKey(query)))));
}

function parseCompactCount(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) return Math.round(raw);
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase().replace(/,/g, '');
  const match = cleaned.match(/^(\d+(?:\.\d+)?)([km])?$/);
  if (!match) return null;
  const base = Number(match[1]);
  if (!Number.isFinite(base)) return null;
  const multiplier = match[2] === 'm' ? 1_000_000 : match[2] === 'k' ? 1_000 : 1;
  return Math.round(base * multiplier);
}

async function fetchGitHubStars(repo: string, token?: string): Promise<number | null> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'nabilrn-portfolio-metrics-worker/1.0',
  };
  if (token?.trim()) headers.Authorization = `Bearer ${token.trim()}`;

  try {
    const upstream = await fetch(`https://api.github.com/repos/${repo}`, { headers });
    if (upstream.ok) {
      const data = await upstream.json() as { stargazers_count?: unknown };
      const count = parseCompactCount(data?.stargazers_count);
      if (count !== null) return count;
    }
  } catch {
    // Fall through to Shields fallback when GitHub API rate-limits shared egress IPs.
  }

  try {
    const shields = await fetch(`https://img.shields.io/github/stars/${repo}.json`, {
      headers: { Accept: 'application/json', 'User-Agent': 'nabilrn-portfolio-metrics-worker/1.0' },
    });
    if (shields.ok) {
      const data = await shields.json() as { value?: unknown; message?: unknown };
      const count = parseCompactCount(data?.value ?? data?.message);
      if (count !== null) return count;
    }
  } catch {
    // Both upstreams unavailable.
  }

  return null;
}

async function getGitHubStats(request: Request, env: Env, ctx?: WorkerExecutionContext): Promise<Response> {
  const repo = (env.GITHUB_REPO ?? DEFAULT_GITHUB_REPO).trim() || DEFAULT_GITHUB_REPO;
  const cacheKey = `https://cache.internal/portfolio-metrics/github/${encodeURIComponent(repo)}`;
  const cache = defaultCache();
  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      return json(request, env, await cached.json(), { headers: { 'X-Cache': 'HIT' } });
    }
  }

  const stars = await fetchGitHubStars(repo, env.GITHUB_TOKEN);
  if (stars === null) {
    return json(request, env, { error: 'GitHub stats unavailable' }, { status: 502 });
  }
  const payload = { repo, stars, updatedAt: new Date().toISOString() };
  if (cache) {
    const entry = new Response(JSON.stringify(payload), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': `public, max-age=${GITHUB_CACHE_TTL_SECONDS}`,
      },
    });
    scheduleWork(ctx, cache.put(cacheKey, entry));
  }
  return json(request, env, payload, { headers: { 'X-Cache': 'MISS' } });
}

async function backupMetricsToR2(db: D1Database, bucket: R2Bucket | undefined, now = new Date()) {
  if (!bucket) return null;
  const day = utcDayKey(now);
  const [postsResult, dailyResult] = await Promise.all([
    db
      .prepare('SELECT post_id, views, likes, shares, updated_at FROM post_metrics ORDER BY post_id ASC')
      .bind()
      .all<PostMetricsSnapshotRow>(),
    db
      .prepare(`
        SELECT substr(hour, 1, 10) AS day, SUM(views) AS views
        FROM analytics_hourly
        GROUP BY day
        ORDER BY day DESC
        LIMIT ?1
      `)
      .bind(ANALYTICS_RETENTION_DAYS)
      .all<DayViewsRow>(),
  ]);

  const snapshot = JSON.stringify({
    generatedAt: now.toISOString(),
    day,
    postMetrics: postsResult.results ?? [],
    dailyPageviews: dailyResult.results ?? [],
  });
  const key = `backups/d1-${day}.json`;
  const options: R2PutOptions = {
    httpMetadata: {
      contentType: 'application/json; charset=utf-8',
      cacheControl: 'private, no-store',
    },
  };
  await Promise.all([
    bucket.put(key, snapshot, options),
    bucket.put('backups/latest.json', snapshot, options),
  ]);
  return key;
}

async function pruneOldAnalytics(db: D1Database, now = new Date()) {
  const cutoff = new Date(now.getTime() - ANALYTICS_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const cutoffHour = utcHourKey(cutoff);
  await db.batch([
    db.prepare('DELETE FROM analytics_hourly WHERE hour < ?1').bind(cutoffHour),
    db.prepare('DELETE FROM analytics_hourly_visitors WHERE hour < ?1').bind(cutoffHour),
  ]);
  return cutoffHour;
}

async function handleRequest(request: Request, env: Env, ctx?: WorkerExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const pathname = normalizeRoutePath(url.pathname);

    if (request.method === 'OPTIONS') {
      if (!isAllowedOrigin(request, env)) return json(request, env, { error: 'Origin not allowed' }, { status: 403 });
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }

    if (request.method === 'POST' && !isAllowedOrigin(request, env)) {
      return json(request, env, { error: 'Origin not allowed' }, { status: 403 });
    }

    const postId = extractPostId(pathname);
    const knownRoute = pathname === '/analytics/summary'
      || pathname === '/analytics/view'
      || pathname === '/stats/github'
      || pathname === '/health'
      || Boolean(postId);
    if (!knownRoute) return json(request, env, { error: 'Not found' }, { status: 404 });
    if (request.method === 'GET' || request.method === 'POST') {
      // Anonymous IDs are client-controlled. A generous per-IP limit is a coarse
      // abuse guard (not identity or a strict global quota); shared NATs can share it.
      const key = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      const limiter = request.method === 'POST' ? env.WRITE_LIMITER : env.READ_LIMITER;
      if (!(await limiter.limit({ key })).success) {
        return json(request, env, { error: 'Rate limit exceeded' }, {
          status: 429, headers: { 'Retry-After': '60' },
        });
      }
    }

    if (pathname === '/health') {
      if (request.method !== 'GET') {
        return json(request, env, { error: 'Method not allowed' }, { status: 405 });
      }
      const cf = (request as Request & { cf?: { colo?: string } }).cf;
      const [dbPing, bgmHead] = await Promise.all([
        readOnlyDb(env.DB).prepare('SELECT 1 AS ok').bind().first<{ ok: number }>().catch(() => null),
        env.ASSETS_BUCKET?.head('audio/2_23_AM.mp3').catch(() => null) ?? Promise.resolve(null),
      ]);
      return json(request, env, {
        ok: Boolean(dbPing?.ok),
        service: 'portfolio-metrics-api',
        colo: cf?.colo ?? 'LOCAL',
        storage: {
          d1: Boolean(dbPing?.ok),
          r2: Boolean(env.ASSETS_BUCKET),
          r2AudioBytes: bgmHead?.size ?? 0,
        },
        timestamp: new Date().toISOString(),
      });
    }

    if (pathname === '/analytics/summary') {
      if (request.method !== 'GET') {
        return json(request, env, { error: 'Method not allowed' }, { status: 405 });
      }
      const parsed = parseSummaryQuery(url);
      if ('error' in parsed) {
        return badRequest(request, env, parsed.error);
      }
      return getCachedAnalyticsSummary(request, env, parsed, ctx);
    }

    if (pathname === '/stats/github') {
      if (request.method !== 'GET') {
        return json(request, env, { error: 'Method not allowed' }, { status: 405 });
      }
      return getGitHubStats(request, env, ctx);
    }

    if (pathname === '/analytics/view') {
      if (request.method !== 'POST') {
        return json(request, env, { error: 'Method not allowed' }, { status: 405 });
      }

      const payload = await readJsonObject(request);
      if (payload.path !== undefined && (typeof payload.path !== 'string' || payload.path.length > 180)) {
        return badRequest(request, env, 'Invalid analytics path.');
      }
      const visitorId = normalizeVisitorId(payload.visitorId);
      if (!visitorId) return badRequest(request, env, 'Missing visitorId for analytics view.');

      const path = normalizePath(typeof payload.path === 'string' ? payload.path : undefined);
      await env.DB.batch(siteViewStatements(env.DB, path, visitorId));
      invalidateSummaryCache(ctx);
      return json(request, env, { ok: true });
    }

    if (!postId) return json(request, env, { error: 'Not found' }, { status: 404 });

    if (request.method === 'GET') {
      const visitorId = normalizeVisitorId(url.searchParams.get('visitorId')) ?? undefined;
      const reader = env.LEGACY_METRICS ? env.DB : readOnlyDb(env.DB);
      let state = await readEngagementState(reader, postId, visitorId);
      if (await importMissingLegacyState(env, state, postId, visitorId)) {
        state = await readEngagementState(env.DB, postId, visitorId);
      }
      return json(request, env, formatEngagementState(state, visitorId));
    }

    if (request.method !== 'POST') {
      return json(request, env, { error: 'Method not allowed' }, { status: 405 });
    }

    const payload = await readJsonObject(request);
    if (payload.liked !== undefined && typeof payload.liked !== 'boolean') {
      return badRequest(request, env, 'Invalid liked value.');
    }

    const visitorId = normalizeVisitorId(payload.visitorId) ?? undefined;
    const action = payload.action;
    if (!action) return badRequest(request, env, 'Missing action.');

    if (action !== 'view' && action !== 'like' && action !== 'share') {
      return badRequest(request, env, 'Unknown action.');
    }
    if (action !== 'share' && !visitorId) {
      return badRequest(request, env, `Missing visitorId for ${action}.`);
    }

    if (env.LEGACY_METRICS) {
      const state = await readEngagementState(env.DB, postId, visitorId);
      await importMissingLegacyState(env, state, postId, visitorId);
    }

    if (action === 'view' && visitorId) {
      await registerArticleView(env.DB, postId, visitorId);
      invalidateSummaryCache(ctx);
    } else if (action === 'like' && visitorId) {
      await setLikeState(env.DB, postId, visitorId, typeof payload.liked === 'boolean' ? payload.liked : undefined);
    } else {
      await env.DB.prepare(`
        INSERT INTO post_metrics (post_id, shares)
        VALUES (?1, 1)
        ON CONFLICT(post_id) DO UPDATE SET
          shares = post_metrics.shares + 1,
          updated_at = CURRENT_TIMESTAMP
      `).bind(postId).run();
    }

    const state = await readEngagementState(env.DB, postId, visitorId);
    return json(request, env, formatEngagementState(state, visitorId));
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const start = Date.now();
    const path = normalizeRoutePath(new URL(request.url).pathname);
    const route = path === '/analytics/summary' || path === '/analytics/view' || path === '/stats/github' || path === '/health'
      ? path : path.startsWith('/metrics/') ? '/metrics/:post' : 'other';
    let response: Response;
    try {
      response = await handleRequest(request, env, ctx);
    } catch (error) {
      if (error instanceof PayloadError) {
        response = json(request, env, { error: error.message }, { status: error.status });
      } else {
        response = json(request, env, { error: 'Internal server error' }, { status: 500 });
      }
    }
    // Do not log raw URLs, client IPs, visitor IDs, request bodies, or DB errors.
    console.log(JSON.stringify({ event: 'metrics_request', route, method: request.method,
      status: response.status, durationMs: Date.now() - start }));
    return response;
  },

  async scheduled(controller, env): Promise<void> {
    const start = Date.now();
    const now = new Date(controller.scheduledTime || Date.now());
    const backupKey = await backupMetricsToR2(env.DB, env.ASSETS_BUCKET, now).catch(() => null);
    const cutoffHour = await pruneOldAnalytics(env.DB, now);
    console.log(JSON.stringify({
      event: 'analytics_retention_prune',
      cron: controller.cron,
      backupKey,
      cutoffHour,
      durationMs: Date.now() - start,
    }));
  },
} satisfies ExportedHandler<Env>;
