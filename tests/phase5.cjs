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
const {
    overview,
    recentErrors,
    errorRoute,
  } = require('../src/services/overview.ts'),
  ch = require('../src/services/channel.ts'),
  g = require('../src/services/group.ts'),
  n = require('../src/services/notice.ts'),
  { methodsFor } = require('../server/channel-routes');
const site = {
  id: 'a',
  baseUrl: 'https://fixture.invalid',
  userId: 8,
  accessToken: 'fixture',
};
function fixture(t, fn) {
  return t.mock.method(global, 'fetch', async (u, o) =>
    Response.json({
      success: true,
      data: await fn(
        new URL(u),
        o.method,
        o.body ? JSON.parse(o.body) : undefined,
      ),
    }),
  );
}
test('1H shared range, errors, aggregate and drill-down', async (t) => {
  const end = 1760000000000;
  fixture(t, (u) => {
    assert.equal(
      +u.searchParams.get('end_timestamp') -
        u.searchParams.get('start_timestamp'),
      3600,
    );
    if (u.pathname === '/api/data/') return [];
    if (u.pathname === '/api/log/stat') return { quota: 1 };
    assert.equal(u.searchParams.get('type'), '5');
    return {
      items: [
        { id: 1, type: 5, content: 'status_code=502' },
        { id: 2, type: 5, other: '{"status_code":502}' },
      ],
    };
  });
  await overview(site, 1 / 24, end);
  assert.deepEqual(
    (await recentErrors(site, 1, end)).byCode.map(([k, r]) => [k, r.length]),
    [['502', 2]],
  );
  assert.deepEqual(errorRoute(1, end).params, {
    type: '5',
    hours: '1',
    endMs: String(end),
  });
});
test('category isolation, export/import, delete fallback and channel pruning', async () => {
  const Module = require('module'),
    m = new Module('category-fixture');
  m.require = (k) =>
    k === 'valtio'
      ? { proxy: (x) => x }
      : k === 'react-native'
        ? { Platform: { OS: 'ios' } }
        : { setItemAsync: async () => {} };
  m._compile(
    ts.transpileModule(
      fs.readFileSync(
        require.resolve('../src/store/channel-categories.ts'),
        'utf8',
      ),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText,
    'categories.ts',
  );
  const l = m.exports;
  const a = await l.addLocalCategory('a', 'VIP');
  await l.assignChannelCategory('a', 7, a.id);
  assert.equal(
    l.getChannelCategoryId(l.channelCategoryState.bySite.b, 7),
    l.UNCLASSIFIED_ID,
  );
  await l.importSiteCategoriesJson('b', l.exportSiteCategoriesJson('a'));
  await l.deleteLocalCategory('a', a.id);
  assert.equal(
    l.getChannelCategoryId(l.channelCategoryState.bySite.a, 7),
    l.UNCLASSIFIED_ID,
  );
  assert.equal(
    l.getChannelCategoryId(l.channelCategoryState.bySite.b, 7),
    a.id,
  );
  await l.pruneDeletedChannel('b', 7);
  assert.equal(
    l.getChannelCategoryId(l.channelCategoryState.bySite.b, 7),
    l.UNCLASSIFIED_ID,
  );
});
test('channel model and write contracts', async (t) => {
  const calls = [];
  fixture(t, (u, m, b) => {
    calls.push([u.pathname, m, b]);
    return ['a', 'b'];
  });
  assert.deepEqual(await ch.fetchChannelModels(site, 3), ['a', 'b']);
  const f = {
    name: 'fixture',
    key: 'fixture',
    type: 1,
    base_url: '',
    group: 'default',
    models: 'a',
    priority: 0,
    weight: 1,
    model_mapping: '',
  };
  await ch.saveChannel(site, f);
  await ch.saveChannel(site, { ...f, key: '' }, 3);
  assert.equal(calls[0][0], '/api/channel/fetch_models/3');
  assert.deepEqual(calls[1][2], { mode: 'single', channel: f });
  assert.equal(calls[2][2].id, 3);
  assert.ok(!('key' in calls[2][2]) && !('status' in calls[2][2]));
});
function optionFixture(t, role = 100) {
  const map = {
    GroupRatio: '{"default":1,"team":2,"other":3}',
    UserUsableGroups: '{"default":"base"}',
    AutoGroups: '["default"]',
    TopupGroupRatio: '{}',
    GroupGroupRatio: '{"advanced":42}',
    Notice: 'system',
    'console_setting.announcements': '[]',
    'console_setting.announcements_enabled': 'true',
  };
  const writes = [],
    reads = [];
  fixture(t, (u, m, b) => {
    if (u.pathname === '/api/user/self') return { id: 8, role };
    if (u.pathname === '/api/notice') return map.Notice;
    if (u.pathname === '/api/status')
      return { announcements_enabled: true, announcements: [] };
    if (m === 'GET') {
      reads.push(1);
      return Object.entries(map).map(([key, value]) => ({ key, value }));
    }
    writes.push(b.key);
    map[b.key] = b.value;
  });
  return { map, reads, writes };
}
test('group deltas preserve other groups and hidden options', async (t) => {
  const { map, writes, reads } = optionFixture(t);
  await g.changeGroup(site, { name: 'team', ratio: 4, auto: true });
  assert.deepEqual(writes, ['GroupRatio', 'AutoGroups']);
  assert.equal(reads.length, 1);
  assert.deepEqual(JSON.parse(map.GroupRatio), {
    default: 1,
    team: 4,
    other: 3,
  });
  assert.equal(map.GroupGroupRatio, '{"advanced":42}');
  await assert.rejects(g.changeGroup(site, { name: 'default', remove: true }));
});
test('non-root public notice reads; option operations fail before option reads/writes', async (t) => {
  const x = optionFixture(t, 10);
  const base = await n.publicNotices(site);
  assert.equal(base.system, 'system');
  await assert.rejects(g.changeGroup(site, { name: 'team', ratio: 1 }));
  await assert.rejects(n.saveNotices(site, base, { ...base, system: '' }));
  assert.deepEqual(x.reads, []);
  assert.deepEqual(x.writes, []);
});
test('both notice contracts, whole list, switch, clearing notice and conflict', async (t) => {
  const x = optionFixture(t);
  const base = await n.adminNotices(site);
  const draft = {
    system: '',
    enabled: false,
    items: [
      {
        id: 1,
        type: 'warning',
        content: '**Maintenance**',
        extra: 'short',
        publishDate: new Date().toISOString(),
      },
    ],
  };
  await n.saveNotices(site, base, draft);
  assert.deepEqual(await n.adminNotices(site), draft);
  await assert.rejects(
    n.saveNotices(site, base, { ...base, system: 'stale' }),
    /变更/,
  );
  assert.equal(x.writes.length, 3);
});
test('proxy matrix only grants listed methods', () => {
  for (const [p, m] of [
    ['/api/channel/', 'POST'],
    ['/api/channel/fetch_models/1', 'GET'],
    ['/api/option/', 'PUT'],
    ['/api/notice', 'GET'],
  ])
    assert.ok(methodsFor(p).includes(m));
  assert.ok(!methodsFor('/api/notice').includes('PUT'));
  assert.equal(methodsFor('/api/channel/fetch_models/0'), undefined);
});
test('balance envelope: zero, legacy forms and missing numeric value', () => {
  for (const [e, v] of [
    [{ balance: 0, data: 8 }, 0],
    [{ balance: 1.2345 }, 1.2345],
    [{ data: 2 }, 2],
    [{ data: { balance: -1 } }, -1],
  ])
    assert.equal(ch.unpackBalance(e).value, v);
  assert.deepEqual(ch.unpackBalance({ raw_response: 'fixture' }), {
    kind: 'raw',
    text: 'fixture',
  });
});
test('blank/missing/null group options are independent; malformed options are never overwritten', () => {
  for (const v of ['', null, '   ', 'null']) {
    const x = g.groupValues(
      new Map([
        ['GroupRatio', '{"default":2}'],
        ['AutoGroups', v],
      ]),
    );
    assert.equal(x.GroupRatio.default, 2);
    assert.deepEqual(x.AutoGroups, []);
  }
  const o = new Map([
    ['TopupGroupRatio', '{'],
    ['GroupRatio', '{"default":1}'],
  ]);
  assert.equal(g.groupValues(o).GroupRatio.default, 1);
  assert.throws(() => g.groupValues(o, true));
});
test('error bucket drilldown by category and HTTP code', () => {
  const { groupErrors } = require('../src/services/live-log.ts');
  const rows = [
    'HTTP 429',
    'request timed out',
    'HTTP 503',
    'HTTP 401',
    'insufficient quota',
    'HTTP 400',
    'unexpected',
  ].map((content, id) => ({ content, id, metadata: {} }));
  assert.deepEqual(
    groupErrors(rows, 'category').map((x) => x[0]),
    [
      '限流',
      '超时',
      '上游 5xx',
      '访问受限/鉴权',
      '额度不足',
      '请求/模型错误',
      '其他失败',
    ],
  );
  assert.deepEqual(
    groupErrors(rows, 'code')
      .find(([k]) => k === '无状态码')[1]
      .map((r) => r.id),
    [1, 4, 6],
  );
});
test('topup: quota precedes text, redemption, audit delta, payment, missing', () => {
  const { topupInfo } = require('../src/services/live-log.ts');
  const p = (quota, content, m) => topupInfo({ quota, content }, m, 100);
  assert.equal(p(200, 'Topped up ¥9.99', {}).credit, 2);
  assert.equal(
    p(0, 'Topped up ¥9.99 with a redemption code, code ID 77', {}).credit,
    9.99,
  );
  assert.equal(
    p(0, '', { op: { params: { from: 500, to: 350 } } }).credit,
    -1.5,
  );
  assert.deepEqual(
    p(0, '', {
      content_parts: [{ params: { quota: '¥2.40', amount: '1.50' } }],
    }),
    { credit: 2.4, paid: 1.5, description: '充值记录' },
  );
  assert.equal(p(0, 'payment amount: 3.20', {}).paid, 3.2);
  assert.equal(p(0, 'code ID 77', {}).credit, null);
});
test('announcement local date and Chinese badge tones', () => {
  const { formatDisplayTime } = require('../src/lib/formatters.ts');
  assert.equal(
    formatDisplayTime(new Date(2026, 10, 10, 1, 58).toISOString()),
    '2026-11-10 01:58',
  );
  assert.deepEqual(
    n.kinds.map((k) => n.noticeBadge(k).label),
    ['常规', '进行中', '成功', '警告', '异常'],
  );
});
test('balance labels and translated upstream 404', async (t) => {
  assert.equal(
    ch.balanceText({ balance: 0, balance_updated_time: 0 }),
    '未查询',
  );
  assert.equal(ch.balanceText({ balance: 0, balance_updated_time: 1 }), '0');
  assert.equal(
    ch.balanceText({
      balance: 1.234567,
      balance_updated_time: 0,
      balance_detail: { unit: 'points' },
    }),
    '1.234567 points',
  );
  t.mock.method(global, 'fetch', () =>
    Response.json({ success: false, message: 'status code: 404' }),
  );
  await assert.rejects(ch.builtinBalance(site, 2), /上游未提供兼容的余额接口/);
});
test('same code multiple categories, metadata precedence, no guessing numeric IDs', () => {
  const {
    groupErrors,
    errorDimensions,
  } = require('../src/services/live-log.ts');
  const a = {
      content: 'status_code=503, No available accounts',
      metadata: { status_code: 403 },
    },
    b = { content: 'insufficient quota', metadata: { status_code: 403 } },
    d = { content: 'order 503', metadata: {} };
  assert.deepEqual(errorDimensions(a), {
    code: '403',
    category: '无可用账号/渠道',
  });
  assert.equal(errorDimensions(d).code, '无状态码');
  const g = groupErrors([a, b], 'code');
  assert.equal(g[0][1][1], b);
  assert.equal(groupErrors([a, b], 'category').length, 2);
});
test('online and subscription amounts stay separate; positive audit delta', () => {
  const { topupInfo } = require('../src/services/live-log.ts');
  const p = (content, m) => topupInfo({ content, quota: 0 }, m, 100);
  assert.equal(p('', { op: { params: { from: 100, to: 260 } } }).credit, 1.6);
  const pay = p('Online top-up succeeded', {
    content_parts: [{ params: { quota: 250, amount: '2.00' } }],
  });
  assert.equal(pay.credit, 2.5);
  assert.equal(pay.paid, 2);
  const sub = p('Subscription purchased with balance', {
    content_parts: [{ params: { quota: '¥2', amount: '3.50' } }],
  });
  assert.equal(sub.description, '订阅记录');
  assert.equal(sub.credit, null);
  assert.equal(sub.paid, 3.5);
  assert.equal(p('兑换码 ID 503', {}).credit, null);
});
test('three diagnostic views retain matching rows and sample percentages', () => {
  const {
      diagnosticChannels,
      groupSummary,
    } = require('../src/services/overview.ts'),
    { groupErrors } = require('../src/services/live-log.ts');
  const rows = [
    {
      channel: 7,
      channel_name: 'A',
      model_name: 'demo',
      content: 'status_code=503 no available accounts',
    },
    { channel: 7, channel_name: 'A', model_name: 'demo', content: 'HTTP 429' },
    { channel: 0, model_name: 'other', content: 'request 999' },
  ];
  assert.deepEqual(diagnosticChannels(rows), [[7, rows.slice(0, 2)]]);
  assert.equal(
    groupErrors(rows, 'category').find(([k]) => k === '无可用账号/渠道')[1][0],
    rows[0],
  );
  assert.equal(
    groupErrors(rows, 'code').find(([k]) => k === '429')[1][0],
    rows[1],
  );
  assert.equal(groupSummary(rows.slice(0, 2), 3).fraction, 2 / 3);
  assert.deepEqual(groupSummary(rows, 3).models, ['demo', 'other']);
});
test('channel rates only use exact type totals, bounded query, sample and missing denominator', async (t) => {
  const { channelErrorRate } = require('../src/services/overview.ts');
  let totals = { 2: 7, 5: 2 };
  const calls = [];
  fixture(t, (u) => {
    calls.push(u.pathname);
    assert.equal(u.searchParams.get('channel'), '7');
    assert.equal(u.searchParams.get('page_size'), '1');
    assert.equal(u.searchParams.get('p'), '1');
    assert.equal(
      +u.searchParams.get('end_timestamp') -
        u.searchParams.get('start_timestamp'),
      86400,
    );
    return { items: [], total: totals[u.searchParams.get('type')] };
  });
  const get = () => channelErrorRate(site, 7, 24, 1760000000000);
  assert.deepEqual(await get(), {
    success: 7,
    errors: 2,
    total: 9,
    low: true,
    rate: 2 / 9,
  });
  assert.equal(calls.length, 2);
  totals = { 2: 9, 5: 1 };
  assert.equal((await get()).low, false);
  totals = { 2: 0, 5: 0 };
  assert.equal((await get()).rate, null);
  totals = {};
  await assert.rejects(get(), /总数/);
});
test('wallet protocol: only endpoint HTTP 404 or unsupported permits builtin fallback', async (t) => {
  let reply,
    status = 200;
  const seen = [];
  t.mock.method(global, 'fetch', (u, o) => {
    const path = new URL(u);
    seen.push(path.pathname);
    assert.equal(o.method, 'GET');
    if (path.pathname.includes('/wallet_balance/')) {
      assert.equal(path.searchParams.get('provider'), 'newapi');
      return new Response(JSON.stringify(reply), { status });
    }
    return Response.json({ success: true, balance: 9 });
  });
  const refresh = () => ch.refreshBalance(site, 7, 'newapi');
  reply = {
    success: true,
    data: {
      kind: 'wallet',
      provider: 'newapi',
      status: 'ok',
      display_text: '0 USD',
      raw_balance: 0,
      updated_at: 100,
    },
  };
  assert.equal((await refresh()).text, '0 USD');
  reply = {
    success: true,
    data: {
      kind: 'unavailable',
      status: 'no_wallet_field',
      note: '钱包不可用',
    },
  };
  await assert.rejects(refresh(), /钱包不可用/);
  reply = { success: false, message: 'upstream 404' };
  await assert.rejects(refresh());
  assert.equal(seen.length, 3);
  status = 403;
  await assert.rejects(refresh());
  assert.equal(seen.length, 4);
  status = 404;
  assert.equal((await refresh()).text, '9');
  status = 200;
  reply = {
    success: true,
    data: { kind: 'unsupported', status: 'unsupported' },
  };
  assert.equal((await refresh()).text, '9');
  assert.equal(seen.filter((p) => p.includes('/update_balance/')).length, 2);
});
test('wallet display cache isolates sites and addresses and excludes extra fields', async () => {
  const Module = require('module'),
    m = new Module('wallet-cache');
  let stored = '';
  m.require = (k) =>
    k === 'valtio'
      ? { proxy: (x) => x }
      : k === 'react-native'
        ? { Platform: { OS: 'ios' } }
        : {
            setItemAsync: async (_k, v) => {
              stored = v;
            },
          };
  m._compile(
    ts.transpileModule(
      fs.readFileSync(
        require.resolve('../src/store/channel-balance-cache.ts'),
        'utf8',
      ),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText,
    'wallet-cache.ts',
  );
  const b = m.exports;
  const url = 'https://fixture.invalid/v1';
  b.remember('a', 7, url, {
    kind: 'wallet',
    provider: 'sub2api',
    text: '0 USD',
    updatedAt: 5,
    note: '',
    key: 'DO_NOT_STORE',
  });
  b.prefer('a', 7, url, 'newapi');
  assert.equal(b.cached(b.balances.rows, 'a', 7, url).displayText, '0 USD');
  assert.equal(
    b.cached(b.balances.rows, 'a', 7, url).preferredProvider,
    'newapi',
  );
  assert.equal(b.cached(b.balances.rows, 'b', 7, url), undefined);
  assert.equal(b.cached(b.balances.rows, 'a', 7, url + '/next'), undefined);
  await new Promise((r) => setImmediate(r));
  assert.ok(stored && !stored.includes('DO_NOT_STORE'));
});
