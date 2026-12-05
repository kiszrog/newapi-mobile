const test = require('node:test'),
  a = require('node:assert/strict'),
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
const u = require('../src/services/user.ts'),
  r = require('../src/services/redemption.ts'),
  { writePolicy } = require('../src/services/asset-page.ts'),
  { createProxy } = require('../server/index');
const s = {
  id: 's',
  userId: 1,
  accessToken: 'fixture',
  baseUrl: 'https://site.example',
  quotaPerUnit: 100,
};
const ok = (data) => Response.json({ success: true, data });
const user = {
  id: 2,
  username: 'test',
  display_name: 'Test',
  group: 'vip',
  quota: 150,
  role: 1,
  status: 1,
  custom_field: 'retained',
  password: 'fixture',
};
test('user and redemption search, both page bases, isolated keys', async (t) => {
  let url;
  t.mock.method(global, 'fetch', (x) => {
    url = new URL(x);
    return ok({ items: [], total: 0 });
  });
  for (const [fn, path, key] of [
    [u.listUsers, 'user', u.userKey],
    [r.listCodes, 'redemption', r.redemptionKey],
  ]) {
    for (const base of [0, 1])
      for (const k of ['', 'x + y']) {
        await fn({ ...s, pageIndexBase: base }, k, 2);
        a.equal(url.pathname, `/api/${path}/${k ? 'search' : ''}`);
        a.equal(url.searchParams.get('keyword'), k || null);
        a.equal(url.searchParams.get('p'), String(1 + base));
      }
    a.notDeepEqual(key('one'), key('two'));
  }
});
test('fresh GET before full PUT; three quota modes, retained fields, no password', async (t) => {
  let seq = [];
  t.mock.method(global, 'fetch', (url, o) => {
    seq.push([new URL(url).pathname, o.method, o.body]);
    return ok(user);
  });
  for (const [mode, usd, next] of [
    ['add', '1.23', 273],
    ['subtract', '1', 50],
    ['set', '0', 0],
  ]) {
    seq = [];
    await u.adjustQuota(s, 2, mode, usd);
    a.deepEqual(
      seq.map(([p, m]) => [p, m]),
      [
        ['/api/user/2', 'GET'],
        ['/api/user/', 'PUT'],
      ],
    );
    const { password: _omitted, ...safe } = user;
    a.deepEqual(JSON.parse(seq[1][2]), { ...safe, quota: next });
  }
});
test('invalid balance, mismatched ID and failed write never retry', async (t) => {
  let writes = 0;
  const m = t.mock.method(global, 'fetch', (_, o) => {
    if (o.method === 'PUT') {
      writes++;
      throw Error('timeout');
    }
    return ok(user);
  });
  await a.rejects(u.adjustQuota(s, 2, 'subtract', '2'), /负数/);
  await a.rejects(u.adjustQuota(s, 2, 'add', '-1'));
  await a.rejects(u.adjustQuota(s, 2, 'add', '1'), /timeout/);
  a.equal(writes, 1);
  a.equal(writePolicy.retry, false);
  m.mock.mockImplementation(() => ok({ ...user, id: 3 }));
  await a.rejects(u.adjustQuota(s, 2, 'set', '0'), /ID/);
});
test('status changes and no self-disable', async (t) => {
  const seq = [];
  t.mock.method(global, 'fetch', (url, o) => {
    seq.push([new URL(url).pathname, o.method, JSON.parse(o.body)]);
    return ok(null);
  });
  await a.rejects(u.manageUser(s, 1, 'disable'));
  for (const action of ['disable', 'enable']) await u.manageUser(s, 2, action);
  a.deepEqual(
    seq.map((x) => x[2].action),
    ['disable', 'enable'],
  );
  a.ok(seq.every((x) => x[0] === '/api/user/manage' && x[1] === 'POST'));
});
test('redemption limits, plaintext/copy, toggle and delete', async (t) => {
  const calls = [];
  t.mock.method(global, 'fetch', (url, o) => {
    calls.push([new URL(url), o]);
    return ok(['a', 'b']);
  });
  for (const n of [0, 101, 1.5])
    await a.rejects(r.createCodes(s, 'test', '1', n));
  a.equal(calls.length, 0);
  const codes = await r.createCodes(s, 'test', '0.5', 2);
  a.equal(r.copyText(codes), 'a\nb');
  a.deepEqual(JSON.parse(calls[0][1].body), {
    name: 'test',
    quota: 50,
    count: 2,
  });
  a.throws(() => r.parseKeys(['a', 'a'], 2));
  a.throws(() => r.parseKeys(null, 2));
  for (const st of [1, 2]) {
    await r.toggleCode(s, 5, st);
    a.equal(JSON.parse(calls.at(-1)[1].body).status, st === 1 ? 2 : 1);
  }
  await a.rejects(r.toggleCode(s, 5, 3));
  await r.deleteCode(s, 5);
  a.equal(calls.at(-1)[0].pathname, '/api/redemption/5');
  a.equal(calls.at(-1)[1].method, 'DELETE');
});
test('Phase 4 proxy matrix and forbidden writes never forwarded', async () => {
  const calls = [];
  const server = createProxy(
    { NEWAPI_ALLOWED_UPSTREAMS: 'site.example' },
    (url, o) => {
      calls.push([url.pathname, o.method, o.body]);
      return ok(null);
    },
  ).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const root = `http://127.0.0.1:${server.address().port}/api/`;
    const req = (p, m, data = { id: 2, action: 'enable' }) =>
      fetch(root + p, {
        method: m,
        headers: {
          'x-newapi-site': s.baseUrl,
          'new-api-user': '1',
          'content-type': 'application/json',
        },
        ...(['PUT', 'POST'].includes(m) ? { body: JSON.stringify(data) } : {}),
      });
    for (const [p, ms] of [
      ['user/', ['GET', 'PUT']],
      ['user/search', ['GET']],
      ['user/2', ['GET']],
      ['user/manage', ['POST']],
      ['redemption/', ['GET', 'POST', 'PUT']],
      ['redemption/search', ['GET']],
      ['redemption/2', ['GET', 'DELETE']],
    ])
      for (const m of ms) {
        a.equal((await req(p, m)).status, 200);
        a.equal(calls.at(-1)[1], m);
        if (['POST', 'PUT'].includes(m)) a.ok(JSON.parse(calls.at(-1)[2]).id);
      }
    const n = calls.length;
    for (const [p, m] of [
      ['user/2', 'DELETE'],
      ['user/0', 'GET'],
      ['redemption/-1', 'GET'],
      ['topup', 'POST'],
      ['log/', 'DELETE'],
    ])
      a.ok((await req(p, m)).status >= 400);
    for (const data of [
      { id: 1, action: 'disable' },
      { id: 2, action: 'delete' },
    ])
      a.equal((await req('user/manage', 'POST', data)).status, 403);
    a.equal(calls.length, n);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
