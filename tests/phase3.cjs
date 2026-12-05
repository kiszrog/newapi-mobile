const test = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('fs'),
  ts = require('typescript');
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
const {
    adaptLog,
    listLogs,
    logKey,
    nextLogPage,
  } = require('../src/services/log.ts'),
  { createProxy } = require('../server/index');
const site = {
    id: 'site',
    baseUrl: 'https://a.example',
    accessToken: 'fixture',
    userId: 1,
  },
  f = {
    keyword: '',
    type: 5,
    username: 'a & b',
    token_name: 'full/key',
    model_name: 'x+y',
    channel: '12',
    startMs: 1760000000123,
    endMs: 1760003600999,
  };
test('deprecated keyword search filters one page and preserves raw IDs; forbidden requests do not fall back', async (t) => {
  const paths = [];
  const mock = t.mock.method(global, 'fetch', (url) => {
    const u = new URL(url);
    paths.push(u.pathname);
    if (u.pathname.endsWith('search'))
      return Response.json({ success: false, message: 'deprecated' });
    assert.equal(u.searchParams.has('keyword'), false);
    assert.equal(u.searchParams.get('channel'), '12');
    return Response.json({
      success: true,
      data: {
        total: 9,
        items: [
          { id: 1, content: 'No match' },
          { id: 2, content: 'MATCH TARGET' },
        ],
      },
    });
  });
  const p = await listLogs(site, { ...f, keyword: 'target' }, 1);
  assert.deepEqual(p.ids, [1, 2]);
  assert.deepEqual(
    p.items.map((r) => r.id),
    [2],
  );
  assert.equal(p.total, 9);
  assert.deepEqual(paths, ['/api/log/search', '/api/log/']);
  let calls = 0;
  mock.mock.mockImplementation(() => {
    calls++;
    return Response.json(
      { success: false, message: 'forbidden' },
      { status: 403 },
    );
  });
  await assert.rejects(listLogs(site, { ...f, keyword: 'target' }, 1));
  assert.equal(calls, 1);
});
test('logs list/search: complete filters, escaping, seconds and both page bases', async (t) => {
  let url;
  t.mock.method(global, 'fetch', (u) => {
    url = new URL(u);
    return Response.json({ success: true, data: { total: 0, items: [] } });
  });
  for (const base of [0, 1])
    for (const keyword of ['', 'error / +']) {
      await listLogs({ ...site, pageIndexBase: base }, { ...f, keyword }, 2);
      assert.equal(url.pathname, keyword ? '/api/log/search' : '/api/log/');
      for (const k of ['username', 'token_name', 'model_name', 'channel'])
        assert.equal(url.searchParams.get(k), f[k]);
      assert.equal(url.searchParams.get('keyword'), keyword || null);
      assert.equal(url.searchParams.get('p'), String(1 + base));
      assert.equal(url.searchParams.get('type'), '5');
      assert.equal(url.searchParams.get('start_timestamp'), '1760000000');
      assert.equal(url.searchParams.get('end_timestamp'), '1760003600');
    }
  await listLogs(site, { ...f, startMs: undefined, endMs: undefined }, 1);
  assert.ok(
    !url.searchParams.has('start_timestamp') &&
      !url.searchParams.has('end_timestamp'),
  );
  assert.deepEqual(logKey('a', f), ['logs', 'a', f]);
});
test('type labels, unit conversion and formatted seconds', () => {
  for (const [i, label] of [
    '全部',
    '充值',
    '消费',
    '管理',
    '系统',
    '错误',
  ].entries()) {
    const r = adaptLog({ type: i, created_at: 1760000000, quota: 25 }, 100);
    assert.equal(r.amountUsd, 0.25);
    assert.equal(r.typeLabel, label);
    assert.match(r.displayTime, /^2025-/);
  }
  assert.match(adaptLog({ type: 88 }).typeLabel, /未知/);
});
test('optional metadata: objects, invalid JSON, primitives and empty', () => {
  const obj = { group: 'vip', frt: 0, model_ratio: 1.2 };
  assert.deepEqual(adaptLog({ other: JSON.stringify(obj) }).metadata, obj);
  for (const other of ['', null, '{', 'null', '[]', '5', '"text"'])
    assert.equal(adaptLog({ other }).metadata, null);
});
test('invalid IDs and timestamps rejected before fetch', async (t) => {
  let calls = 0;
  t.mock.method(global, 'fetch', () => {
    calls++;
  });
  for (const channel of ['0', '-1', '1.2', '1e3', 'abc', '9007199254740992'])
    await assert.rejects(listLogs(site, { ...f, channel }, 1), /正整数/);
  await assert.rejects(
    listLogs(site, { ...f, startMs: 1760000000 }, 1),
    /秒级/,
  );
  assert.equal(calls, 0);
});
test('combined management/system filter preserves unfiltered pagination', async (t) => {
  t.mock.method(global, 'fetch', (u) => {
    assert.equal(new URL(u).searchParams.get('type'), '0');
    return Response.json({
      success: true,
      data: {
        items: [2, 3, 4, 5].map((type) => ({ type, id: type })),
        total: 10,
      },
    });
  });
  const page = await listLogs(site, { ...f, type: 'administrative' }, 1);
  assert.deepEqual(
    page.items.map((x) => x.type),
    [3, 4],
  );
  assert.equal(nextLogPage(page, [page]), 2);
  assert.equal(nextLogPage(page, [page, page]), undefined);
});
test('proxy forwards both GET routes; log writes and unknown paths never reach upstream', async () => {
  const seen = [];
  const server = createProxy(
    { NEWAPI_ALLOWED_UPSTREAMS: 'a.example' },
    (u, o) => {
      seen.push([u.pathname, o.method]);
      return Response.json({ success: true });
    },
  ).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  try {
    const root = `http://127.0.0.1:${server.address().port}/api/log/`;
    for (const [suffix, method, status] of [
      ['', 'GET', 200],
      ['search', 'GET', 200],
      ['', 'DELETE', 405],
      ['search', 'DELETE', 405],
      ['', 'POST', 405],
      ['purge', 'GET', 403],
    ]) {
      assert.equal(
        (
          await fetch(root + suffix, {
            method,
            headers: { 'x-newapi-site': site.baseUrl },
          })
        ).status,
        status,
      );
    }
    assert.deepEqual(seen, [
      ['/api/log/', 'GET'],
      ['/api/log/search', 'GET'],
    ]);
  } finally {
    await new Promise((r) => server.close(r));
  }
});
