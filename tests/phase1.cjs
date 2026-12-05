// Run with node --test tests/phase1.cjs; compile the actual TS services in memory.
const ts = require('typescript'),
  fs = require('node:fs'),
  test = require('node:test'),
  assert = require('node:assert/strict');
require.extensions['.ts'] = (m, f) =>
  m._compile(
    ts.transpileModule(fs.readFileSync(f, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    f,
  );
const { verifySite } = require('../src/services/status.ts'),
  { channelHealth, overview } = require('../src/services/overview.ts'),
  { newApiRequest } = require('../src/lib/newApiClient.ts'),
  { createProxy } = require('../server/index');
test('server currency precedence, manual fallback, precision and page defaults', () => {
  const {
    resolveCurrency,
    formatQuota,
    formatAmount,
  } = require('../src/lib/quota.ts');
  const { buildPageParams } = require('../src/lib/pagination.ts');
  assert.equal(resolveCurrency({ custom_currency_symbol: '¥' }, '$'), '¥');
  assert.equal(
    resolveCurrency({ currency_symbol: '$', custom_currency_symbol: '¥' }, '¥'),
    '$',
  );
  assert.equal(resolveCurrency({ currency_symbol: '€' }, '¥'), '¥');
  assert.equal(resolveCurrency(), '$');
  assert.equal(formatQuota(123, 100, '¥'), '¥1.23');
  assert.equal(formatAmount(0.012345, '$', 6), '$0.012345');
  assert.equal(buildPageParams(1, 50), 'p=1&page_size=50');
  assert.equal(buildPageParams(1, 50, 0), 'p=0&page_size=50');
});
const site = {
  id: 'a',
  baseUrl: 'https://a.example',
  userId: 7,
  accessToken: 'test',
  customHeaders: { 'X-Access': 'fixture' },
};
const ok = (data) => Response.json({ success: true, data });
const mock = (t, f) => t.mock.method(global, 'fetch', f);
test('public status + custom headers; strict ID and admin role', async (t) => {
  let role = 10,
    id = 7;
  mock(t, (url, opt) => {
    assert.equal(opt.headers.get('X-Access'), 'fixture');
    if (url.endsWith('/status')) {
      assert.equal(opt.headers.has('Authorization'), false);
      return ok({ version: '1', quota_per_unit: 10 });
    }
    assert.equal(opt.headers.get('New-Api-User'), '7');
    assert.equal(opt.headers.get('Authorization'), 'Bearer test');
    return ok({ role, id });
  });
  for (role of [10, 100]) await verifySite(site);
  role = 1;
  await assert.rejects(verifySite(site), /管理员/);
  role = 100;
  id = 8;
  await assert.rejects(verifySite(site), /ID/);
});
test('business error, WAF page, timeout', async (t) => {
  const m = mock(t, () =>
    Response.json({ success: false, message: 'bad token' }),
  );
  await assert.rejects(verifySite(site), /bad token/);
  m.mock.mockImplementation(() => new Response('<html>'));
  await assert.rejects(newApiRequest(site, '/api/status'), /非 JSON/);
  m.mock.mockImplementation(
    (_, o) =>
      new Promise((_, reject) =>
        o.signal.addEventListener('abort', () => reject(Error())),
      ),
  );
  await assert.rejects(
    newApiRequest(site, '/api/status', { timeoutMs: 5 }),
    /超时/,
  );
});
test('request 100; upstream cap 10; total 23; both page bases', async (t) => {
  let base = 1;
  mock(t, (url) => {
    const q = new URL(url).searchParams;
    assert.equal(q.get('page_size'), '100');
    let start = (Number(q.get('p')) - base) * 10;
    return ok({
      total: 23,
      items: Array.from({ length: Math.min(10, 23 - start) }, (_, i) => ({
        id: start + i,
        status: ((start + i) % 3) + 1,
      })),
    });
  });
  for (base of [0, 1])
    assert.deepEqual(
      await channelHealth({ ...site, pageIndexBase: base }),
      [0, 8, 8, 7],
    );
});
test('repeated channel page is an error, not a partial count', async (t) => {
  mock(t, () => ok({ total: 2, items: [{ id: 1, status: 1 }] }));
  await assert.rejects(channelHealth(site), /分页/);
});
test('time ranges in seconds and grouped model totals', async (t) => {
  const now = 1760000000123;
  let days = 1;
  mock(t, (url) => {
    const u = new URL(url);
    for (const key of ['start_timestamp', 'end_timestamp'])
      assert.match(u.searchParams.get(key), /^\d{10}$/);
    assert.equal(+u.searchParams.get('end_timestamp'), Math.floor(now / 1000));
    assert.equal(
      u.searchParams.get('end_timestamp') -
        u.searchParams.get('start_timestamp'),
      days * 86400,
    );
    return ok(
      u.pathname === '/api/data/'
        ? [
            { created_at: 1760000000, model_name: 'model', quota: 3 },
            { created_at: 1760000000, model_name: 'model', quota: 4 },
          ]
        : { quota: 7 },
    );
  });
  for (days of [1, 7, 30])
    assert.equal((await overview(site, days, now)).models[0].value, 7);
});
test('proxy: multi-site allowlist, CORS, header forwarding and denial', async () => {
  const calls = [];
  const app = createProxy(
    {
      NEWAPI_ALLOWED_UPSTREAMS: 'a.example,b.example',
      NEWAPI_CUSTOM_HEADERS: 'X-Access',
      ALLOW_ORIGIN: 'http://localhost:8081',
    },
    (url, opts) => {
      calls.push([url.origin, opts]);
      return ok({});
    },
  );
  const http = app.listen(0, '127.0.0.1');
  await new Promise((r) => http.once('listening', r));
  try {
    const url = `http://127.0.0.1:${http.address().port}/api/user/self`;
    const headers = {
      origin: 'http://localhost:8081',
      authorization: 'Bearer fixture',
      'new-api-user': '7',
      'x-access': 'pass',
      'x-extra': 'drop',
    };
    const pre = await fetch(url, { method: 'OPTIONS', headers });
    for (const h of ['authorization', 'new-api-user', 'x-access'])
      assert.ok(
        pre.headers
          .get('access-control-allow-headers')
          .toLowerCase()
          .includes(h),
      );
    for (const s of ['a', 'b'])
      assert.equal(
        (
          await fetch(url, {
            headers: { ...headers, 'x-newapi-site': `https://${s}.example` },
          })
        ).status,
        200,
      );
    assert.equal(
      (
        await fetch(url, {
          headers: { ...headers, 'x-newapi-site': 'https://unknown.example' },
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await fetch(url, {
          headers: {
            ...headers,
            origin: 'https://else.example',
            'x-newapi-site': site.baseUrl,
          },
        })
      ).status,
      403,
    );
    assert.equal(calls.length, 2);
    assert.equal(calls[1][1].headers['x-access'], 'pass');
    assert.equal(calls[1][1].headers.authorization, 'Bearer fixture');
    assert.equal(calls[1][1].headers['new-api-user'], '7');
    assert.equal(calls[1][1].headers['x-extra'], undefined);
    assert.equal(calls[1][1].redirect, 'error');
  } finally {
    await new Promise((r) => http.close(r));
  }
});
