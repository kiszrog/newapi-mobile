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
        { id: 1, type: 5, content: 'upstream 502' },
        { id: 2, type: 5, other: '{"status_code":502}' },
      ],
    };
  });
  await overview(site, 1 / 24, end);
  assert.deepEqual((await recentErrors(site, 1, end)).counts, [['502', 2]]);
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
