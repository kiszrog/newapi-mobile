const test = require('node:test'),
  assert = require('node:assert/strict'),
  ts = require('typescript'),
  fs = require('fs');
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
const c = require('../src/services/channel.ts'),
  g = require('../src/services/group.ts'),
  { createProxy } = require('../server/index');
const s = {
    id: 'site',
    baseUrl: 'https://a.example',
    accessToken: 'test',
    userId: 10,
  },
  row = {
    id: 7,
    status: 3,
    group: ' vip,, a ',
    models: 'x, y,',
    used_quota: 20,
    key: 'masked',
  };
const ok = (data) => Response.json({ success: true, data });
test('adapter: CSV, statuses, units and no key', () => {
  for (const [n, b] of ['unknown', 'active', 'disabled', 'error'].entries()) {
    const v = c.adaptChannel({ ...row, status: n }, 10);
    assert.equal(v.statusBadge, b);
    assert.equal(v.usedUsd, 2);
    assert.deepEqual(v.groupList, ['vip', 'a']);
    assert.deepEqual(v.modelList, ['x', 'y']);
    assert.ok(!('key' in v));
  }
});
test('filtered pages, both bases and site-scoped keys', async (t) => {
  let base = 0;
  t.mock.method(global, 'fetch', (url) => {
    const u = new URL(url);
    assert.equal(u.pathname, '/api/channel/search');
    assert.equal(u.searchParams.get('keyword'), 'a & b');
    assert.equal(u.searchParams.get('p'), String(base));
    assert.equal(u.searchParams.get('status'), '3');
    assert.equal(u.searchParams.get('group'), 'vip');
    return ok({ total: 11, items: [row] });
  });
  for (base of [0, 1])
    assert.equal(
      (
        await c.listChannels(
          { ...s, pageIndexBase: base },
          { keyword: 'a & b', group: 'vip', status: 3 },
          1,
        )
      ).total,
      11,
    );
  for (const key of [c.channelKey, g.groupKey])
    assert.notDeepEqual(key('a'), key('b'));
});
test('read before status change; dedicated POST without key or extra fields', async (t) => {
  const calls = [];
  t.mock.method(global, 'fetch', (url, o) => {
    calls.push([new URL(url).pathname, o.method, o.body]);
    return ok(row);
  });
  await c.setChannelStatus(s, 7, 2);
  assert.deepEqual(
    calls.map((x) => x.slice(0, 2)),
    [
      ['/api/channel/7', 'GET'],
      ['/api/channel/7/status', 'POST'],
    ],
  );
  assert.deepEqual(JSON.parse(calls[1][2]), { status: 2 });
});
test('single test reads top-level time including zero; original failure', async (t) => {
  const m = t.mock.method(global, 'fetch', (url) => {
    assert.equal(new URL(url).searchParams.get('model'), 'a/b +');
    return Response.json({ success: true, time: 0, message: 'ok' });
  });
  assert.deepEqual(await c.testChannel(s, 7, 'a/b +'), {
    seconds: 0,
    message: 'ok',
  });
  m.mock.mockImplementation(() =>
    Response.json({ success: false, message: '上游拒绝' }),
  );
  await assert.rejects(c.testChannel(s, 7, ''), /上游拒绝/);
});
test('groups, single balance and delete', async (t) => {
  const m = t.mock.method(global, 'fetch', (url) => {
    assert.ok(url.endsWith('/api/group/'));
    return ok(['vip', 'vip']);
  });
  assert.deepEqual(await g.listGroups(s), ['vip']);
  m.mock.mockImplementation((url) => {
    assert.ok(url.endsWith('/update_balance/7'));
    return ok(12);
  });
  assert.deepEqual(await c.builtinBalance(s, 7), {
    kind: 'balance',
    value: 12,
    text: '12',
  });
  m.mock.mockImplementation((url, opt) => {
    assert.ok(url.endsWith('/channel/7'));
    assert.equal(opt.method, 'DELETE');
    return ok(null);
  });
  await c.deleteChannel(s, 7);
});
test('proxy matrix: CORS, actual methods, body and exact routes', async () => {
  const calls = [];
  const server = createProxy(
    { NEWAPI_ALLOWED_UPSTREAMS: 'a.example' },
    (url, o) => {
      calls.push({ url, o });
      return ok(null);
    },
  ).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  try {
    const base = `http://127.0.0.1:${server.address().port}/api/`;
    const h = {
      'x-newapi-site': s.baseUrl,
      origin: 'http://localhost:8081',
      'content-type': 'application/json',
    };
    let r = await fetch(base + 'channel/', { method: 'OPTIONS', headers: h });
    assert.deepEqual(
      new Set(r.headers.get('access-control-allow-methods').split(',')),
      new Set(['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']),
    );
    for (const [paths, methods] of [
      [
        ['channel/', 'channel/7'],
        ['GET', 'PUT', 'DELETE'],
      ],
      [
        [
          'channel/search',
          'channel/models',
          'models',
          'channel/test',
          'channel/test/7',
          'channel/update_balance',
          'channel/update_balance/7',
          'group/',
        ],
        ['GET'],
      ],
      [['channel/disabled'], ['DELETE']],
    ])
      for (const path of paths)
        for (const method of methods) {
          r = await fetch(base + path, {
            method,
            headers: h,
            body: method === 'PUT' ? '{"id":7}' : undefined,
          });
          assert.equal(r.status, 200);
          assert.equal(calls.at(-1).o.method, method);
          assert.equal(calls.at(-1).o.redirect, 'error');
          if (method === 'PUT')
            assert.deepEqual(JSON.parse(calls.at(-1).o.body), { id: 7 });
        }
    const n = calls.length;
    for (const [path, method, status] of [
      ['channel/7', 'POST', 405],
      ['channel/test/7', 'DELETE', 405],
      ['channel/disabled', 'GET', 405],
      ['channel/7/extra', 'GET', 403],
    ])
      assert.equal(
        (await fetch(base + path, { method, headers: h })).status,
        status,
      );
    assert.equal(calls.length, n);
  } finally {
    await new Promise((r) => server.close(r));
  }
});
