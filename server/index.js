const express = require('express');
const { methodsFor } = require('./channel-routes');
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
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: [...headers, 'X-NewApi-Site'],
    }),
  );
  app.get('/healthz', (_req, res) => res.json({ ok: true }));
  app.use('/api', express.json({ limit: '256kb' }), async (req, res) => {
    const site = req.get('X-NewApi-Site');
    if (!sites.has(site) || !site.startsWith('https://'))
      return res.sendStatus(403);
    const url = new URL(site + req.originalUrl);
    const methods = methodsFor(url.pathname);
    if (
      url.origin !== site ||
      !methods ||
      req.originalUrl.split('?')[0] !== url.pathname
    )
      return res.sendStatus(403);
    if (!methods.includes(req.method)) return res.sendStatus(405);
    if (
      ['PUT', 'POST'].includes(req.method) &&
      (!req.is('application/json') || !req.body || Array.isArray(req.body))
    )
      return res.sendStatus(400);
    if (
      url.pathname === '/api/user/manage' &&
      (!Number.isSafeInteger(req.body.id) ||
        req.body.id < 1 ||
        !['enable', 'disable'].includes(req.body.action) ||
        (req.body.action === 'disable' &&
          req.body.id === Number(req.get('new-api-user'))))
    )
      return res.sendStatus(403);
    if (
      url.pathname === '/api/option/' &&
      req.method === 'PUT' &&
      ![
        'GroupRatio',
        'TopupGroupRatio',
        'UserUsableGroups',
        'AutoGroups',
        'Notice',
        'console_setting.announcements',
        'console_setting.announcements_enabled',
      ].includes(req.body.key)
    )
      return res.sendStatus(403);
    try {
      const forwarded = Object.fromEntries(
        headers.filter((k) => req.get(k)).map((k) => [k, req.get(k)]),
      );
      const r = await upstreamFetch(url, {
        method: req.method,
        body: ['PUT', 'POST'].includes(req.method)
          ? JSON.stringify(req.body)
          : undefined,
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
