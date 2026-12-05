const express = require('express');
const cors = require('cors');
const split = (s = '') =>
  s
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
function createProxy(env = process.env, upstreamFetch = fetch) {
  const app = express();
  const sites = new Set(
    split(env.NEWAPI_ALLOWED_UPSTREAMS).map(
      (v) => new URL(v.includes('://') ? v : `https://${v}`).origin,
    ),
  );
  const origins = new Set(
    split(env.ALLOW_ORIGIN || 'http://localhost:8081,http://127.0.0.1:8081'),
  );
  const extra = split(env.NEWAPI_CUSTOM_HEADERS).map((k) => k.toLowerCase());
  if (
    extra.some(
      (k) =>
        !/^[a-z0-9-]+$/.test(k) ||
        /^(host|cookie|origin|referer|connection|content-length|transfer-encoding|forwarded|x-forwarded-.*|proxy-.*|sec-.*|x-newapi-site)$/.test(
          k,
        ),
    )
  )
    throw Error('Invalid custom header configuration');
  const headers = ['authorization', 'new-api-user', 'content-type', ...extra];
  app.use(
    (req, res, next) => {
      if (req.headers.origin && !origins.has(req.headers.origin))
        return res.sendStatus(403);
      next();
    },
    cors({
      origin: [...origins],
      methods: ['GET', 'OPTIONS'],
      allowedHeaders: [...headers, 'X-NewApi-Site'],
    }),
  );
  app.get('/healthz', (_req, res) => res.json({ ok: true }));
  app.use('/api', async (req, res) => {
    if (req.method !== 'GET') return res.sendStatus(405);
    const site = req.get('X-NewApi-Site');
    if (!sites.has(site) || !site.startsWith('https://'))
      return res.sendStatus(403);
    const url = new URL(site + req.originalUrl);
    if (
      url.origin !== site ||
      ![
        '/api/status',
        '/api/user/self',
        '/api/log/stat',
        '/api/data/',
        '/api/channel/',
      ].includes(url.pathname)
    )
      return res.sendStatus(403);
    try {
      const forwarded = Object.fromEntries(
        headers.filter((k) => req.get(k)).map((k) => [k, req.get(k)]),
      );
      const r = await upstreamFetch(url, {
        headers: forwarded,
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
      });
      res
        .status(r.status)
        .set({
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        })
        .type('application/json')
        .send(await r.text());
    } catch {
      res
        .status(502)
        .json({ success: false, message: '上游不可达、重定向或超时' });
    }
  });
  return app;
}
module.exports = { createProxy };
if (require.main === module)
  createProxy().listen(Number(process.env.PORT || 8787), '127.0.0.1');
