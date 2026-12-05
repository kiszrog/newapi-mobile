import { formatAmount } from '../lib/quota';
import { useState } from 'react';
import { Button, Text, TextInput, View, Modal, ScrollView } from 'react-native';
import { useSnapshot } from 'valtio';
import {
  useQuery,
  useInfiniteQuery,
  useQueryClient,
  useMutation,
} from '@tanstack/react-query';
import { ScreenShell } from '../components/screen-shell';
import { ListCard } from '../components/list-card';
import { useDebouncedValue } from '../hooks/use-debounced-value';
import { adminConfigState } from '../store/admin-config';
import { groupKey, listGroups } from '../services/group';
import {
  channelKey,
  listChannels,
  testChannel,
  setChannelStatus,
  refreshBalance,
  deleteChannel,
} from '../services/channel';
import type { ChannelViewModel, NewApiServerConfig } from '../types/newapi';
const labels = ['未知', '启用', '手动禁用', '自动禁用（熔断）'];
export default function Channels() {
  const s = useSnapshot(adminConfigState);
  const site = s.accounts.find((x) => x.id === s.activeAccountId);
  return site ? <ChannelList key={site.id} site={site} /> : null;
}
function ChannelList({ site }: { site: NewApiServerConfig }) {
  const [search, S] = useState(''),
    [group, G] = useState(''),
    [status, F] = useState(0),
    [panel, P] = useState<{
      c: ChannelViewModel;
      kind: 'test' | 'delete';
    } | null>(null),
    [model, M] = useState(''),
    [notice, N] = useState('');
  const filters = { keyword: useDebouncedValue(search.trim()), group, status };
  const cache = useQueryClient();
  const groups = useQuery({
    queryKey: groupKey(site.id),
    queryFn: () => listGroups(site),
  });
  const list = useInfiniteQuery({
    queryKey: [...channelKey(site.id), filters],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => listChannels(site, filters, pageParam),
    getNextPageParam: (last, pages) => {
      const prev = new Set(
        pages.slice(0, -1).flatMap((p) => p.items.map((c) => c.id)),
      );
      const count = new Set([...prev, ...last.items.map((c) => c.id)]).size;
      return count === prev.size ||
        (last.total !== undefined && count >= last.total)
        ? undefined
        : pages.length + 1;
    },
  });
  const rows = [
    ...new Map(
      list.data?.pages.flatMap((p) => p.items.map((c) => [c.id, c] as const)),
    ).values(),
  ];
  const action = useMutation({
    mutationFn: async ({
      kind,
      c,
    }: {
      kind: 'test' | 'balance' | 'toggle' | 'delete';
      c: ChannelViewModel;
    }) => {
      switch (kind) {
        case 'test': {
          const r = await testChannel(site, c.id, model);
          return `${c.name}：${r.message}${r.seconds === undefined ? '' : `（${r.seconds} 秒）`}`;
        }
        case 'balance':
          return `${c.name}：余额 ${await refreshBalance(site, c.id)}`;
        case 'delete':
          await deleteChannel(site, c.id);
          return `已删除 ${c.name}`;
        default:
          await setChannelStatus(site, c.id, c.status === 1 ? 2 : 1);
          return `${c.name} 状态已更新`;
      }
    },
    onSuccess: async (msg) => {
      N(msg);
      P(null);
      await Promise.all([
        cache.invalidateQueries({ queryKey: channelKey(site.id) }),
        cache.invalidateQueries({ queryKey: ['channel-health', site.id] }),
      ]);
    },
    onError: (e) => N(e.message),
  });
  const busy = action.isPending;
  return (
    <ScreenShell
      title="渠道管理"
      subtitle={site.name}
      refreshing={list.isRefetching}
      onRefresh={async () => {
        await Promise.all([list.refetch(), groups.refetch()]);
      }}
    >
      <TextInput
        placeholder="搜索渠道"
        accessibilityLabel="搜索渠道"
        value={search}
        onChangeText={S}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {['全部状态', ...labels.slice(1)].map((label, i) => (
          <Button
            key={i}
            title={label}
            disabled={i === status}
            onPress={() => F(i)}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {['', ...(groups.data ?? [])].map((g) => (
          <Button
            key={g}
            title={g || '全部分组'}
            disabled={g === group}
            onPress={() => G(g)}
          />
        ))}
      </View>
      {[groups.error?.message, list.error?.message, notice]
        .filter(Boolean)
        .map((m, i) => (
          <Text key={i} accessibilityLiveRegion="polite">
            {m}
          </Text>
        ))}
      {list.isPending && <Text>正在加载渠道…</Text>}
      {list.isSuccess && !rows.length && <Text>没有符合条件的渠道</Text>}
      {rows.map((c) => (
        <ListCard
          key={c.id}
          title={c.name}
          meta={`#${c.id} · ${c.groupList.join(' / ')}`}
          badge={labels[c.status] ?? '未知'}
          badgeTone={
            c.status === 1 ? 'success' : c.status === 3 ? 'danger' : 'muted'
          }
        >
          <Text>
            优先级 {c.priority ?? 0} · 权重 {c.weight ?? 0} · {c.response_time}{' '}
            ms
          </Text>
          <Text>
            已用 {formatAmount(c.usedUsd, site.currencySymbol)} · 上游余额{' '}
            {c.balance}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            <Button
              disabled={busy}
              title={c.status === 1 ? '禁用' : '启用'}
              onPress={() => action.mutate({ kind: 'toggle', c })}
            />
            <Button
              disabled={busy}
              title="测活"
              onPress={() => {
                N('');
                M('');
                P({ c, kind: 'test' });
              }}
            />
            <Button
              disabled={busy}
              title="刷新余额"
              onPress={() => action.mutate({ kind: 'balance', c })}
            />
            <Button
              disabled={busy}
              title="删除"
              onPress={() => {
                N('');
                P({ c, kind: 'delete' });
              }}
            />
          </View>
        </ListCard>
      ))}
      {list.hasNextPage && (
        <Button
          title="加载更多"
          disabled={list.isFetching}
          onPress={() => list.fetchNextPage()}
        />
      )}
      <Modal
        visible={!!panel}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!busy) P(null);
        }}
      >
        {panel && (
          <View
            style={{
              flex: 1,
              justifyContent: 'center',
              backgroundColor: '#0006',
              padding: 20,
            }}
          >
            <View
              style={{
                maxHeight: '80%',
                padding: 16,
                backgroundColor: 'white',
              }}
            >
              <ScrollView>
                <Text>
                  {panel.kind === 'delete'
                    ? `确认永久删除 ${panel.c.name}（#${panel.c.id}）？`
                    : `测活：${panel.c.name}`}
                </Text>
                {panel.kind === 'test' && (
                  <>
                    <TextInput
                      placeholder="默认模型（可选）"
                      value={model}
                      onChangeText={M}
                    />
                    {panel.c.modelList.map((m, i) => (
                      <Button
                        key={i}
                        title={m}
                        disabled={model === m || busy}
                        onPress={() => M(m)}
                      />
                    ))}
                  </>
                )}
                <Text>{notice}</Text>
                <Button
                  title={panel.kind === 'delete' ? '确认删除' : '开始测活'}
                  disabled={busy}
                  onPress={() => action.mutate(panel)}
                />
                <Button title="取消" disabled={busy} onPress={() => P(null)} />
              </ScrollView>
            </View>
          </View>
        )}
      </Modal>
    </ScreenShell>
  );
}
