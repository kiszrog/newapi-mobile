import { balances, cached, remember } from '../store/channel-balance-cache';
import { CategoryTools, ChannelTools } from '../components/station-tools';
import {
  channelCategoryState,
  UNCLASSIFIED_ID,
  pruneDeletedChannel,
} from '../store/channel-categories';
import {
  SectionCard,
  AppButton,
  FormField,
  SearchBar,
  FilterChip,
  BottomSheetModal,
  AlertBanner,
  HorizontalChipBar,
} from '@/src/components/ui';
import { BodyText as Text } from '@/src/components/ui/body-text';
import { formatAmount } from '../lib/quota';
import { useState } from 'react';
import { View } from 'react-native';
import { useSnapshot } from 'valtio';
import {
  useQuery,
  useInfiniteQuery,
  useQueryClient,
  useMutation,
} from '@tanstack/react-query';
import { ScreenShell } from '../components/screen-shell';

import { useDebouncedValue } from '../hooks/use-debounced-value';
import { adminConfigState } from '../store/admin-config';
import { groupKey, listGroups } from '../services/group';
import {
  channelKey,
  listChannels,
  testChannel,
  setChannelStatus,
  refreshBalance,
  balanceText,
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
  const wallet = useSnapshot(balances).rows;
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
  const [rawBalance, setRawBalance] = useState('');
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
        case 'balance': {
          const b = await refreshBalance(
            site,
            c.id,
            cached(wallet, site.id, c.id, c.base_url)?.preferredProvider,
          );
          if (b.kind === 'raw') {
            setRawBalance(b.text);
            return '内置渠道余额：上游返回自定义原文';
          }
          const record =
            b.kind === 'wallet'
              ? b
              : {
                  kind: 'builtin' as const,
                  provider: 'builtin',
                  text: b.text,
                  note: '内置渠道余额',
                  updatedAt: Math.floor(Date.now() / 1000),
                };
          remember(site.id, c.id, c.base_url, record);
          return `${c.name}：${b.kind === 'wallet' ? '用户钱包' : '内置渠道余额'} ${b.text} ${record.note}`;
        }
        case 'delete':
          await deleteChannel(site, c.id);
          await pruneDeletedChannel(site.id, c.id);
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
    onError: (e) => N(`${new Date().toLocaleTimeString()} · ${e.message}`),
  });
  const [showGroups, selectGroups] = useState(false),
    [hidden, hide] = useState<string[]>([]);
  const [cat, CAT] = useState('');
  const local = useSnapshot(channelCategoryState).bySite[site.id];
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
      <ChannelTools s={site} />
      <CategoryTools s={site.id} value={cat} onChange={CAT} />
      <SearchBar placeholder="搜索渠道" value={search} onChangeText={S} />
      <HorizontalChipBar>
        {['全部状态', ...labels.slice(1)].map((l, i) => (
          <FilterChip
            key={i}
            label={l}
            active={status === i}
            onPress={() => F(i)}
          />
        ))}
      </HorizontalChipBar>
      <HorizontalChipBar
        trailing={
          <FilterChip
            label={`全部(${groups.data?.length ?? 0})`}
            chevron
            onPress={() => selectGroups(true)}
          />
        }
      >
        {['', ...(groups.data ?? [])].map((g) => (
          <FilterChip
            key={g}
            label={g || '全部分组'}
            active={g === group}
            onPress={() => G(g)}
          />
        ))}
      </HorizontalChipBar>
      <BottomSheetModal
        visible={showGroups}
        title="选择分组"
        onClose={() => selectGroups(false)}
      >
        {['', ...(groups.data ?? [])].map((g) => (
          <FilterChip
            key={g}
            label={g || '全部分组'}
            active={group === g}
            onPress={() => {
              G(g);
              selectGroups(false);
            }}
          />
        ))}
      </BottomSheetModal>
      {[groups.error?.message, list.error?.message].map((m, i) =>
        m && !hidden.includes(m) ? (
          <AlertBanner
            key={i}
            message={m}
            onDismiss={() => hide([...hidden, m])}
          />
        ) : null,
      )}
      {notice && !panel && (
        <AlertBanner
          message={notice}
          tone={action.isError ? 'danger' : 'success'}
          onDismiss={() => N('')}
        />
      )}
      {list.isPending && <Text>正在加载渠道…</Text>}
      {list.isSuccess && !rows.length && <Text>没有符合条件的渠道</Text>}
      {rows
        .filter(
          (c) =>
            !cat ||
            (local?.assignments[String(c.id)] ?? UNCLASSIFIED_ID) === cat,
        )
        .map((c) => (
          <SectionCard
            key={c.id}
            title={c.name}
            meta={`#${c.id} · ${c.groupList.join(' / ')}`}
            badge={labels[c.status] ?? '未知'}
            badgeTone={
              c.status === 1 ? 'success' : c.status === 3 ? 'danger' : 'muted'
            }
          >
            <Text>
              优先级 {c.priority ?? 0} · 权重 {c.weight ?? 0} ·{' '}
              {c.response_time} ms
            </Text>
            <Text>
              已用 {formatAmount(c.usedUsd, site.currencySymbol)} · 上游余额{' '}
              {cached(wallet, site.id, c.id, c.base_url)?.displayText ??
                balanceText(c)}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <AppButton
                disabled={busy}
                variant={c.status === 1 ? 'warning' : 'secondary'}
                title={c.status === 1 ? '禁用' : '启用'}
                onPress={() => action.mutate({ kind: 'toggle', c })}
              />
              <AppButton
                disabled={busy}
                title="测活"
                onPress={() => {
                  N('');
                  M('');
                  P({ c, kind: 'test' });
                }}
              />
              <AppButton
                disabled={busy}
                title="刷新余额"
                onPress={() => action.mutate({ kind: 'balance', c })}
              />
              <AppButton
                disabled={busy}
                variant="danger"
                title="删除"
                onPress={() => {
                  N('');
                  P({ c, kind: 'delete' });
                }}
              />
            </View>
            <ChannelTools s={site} c={c} />
          </SectionCard>
        ))}
      {list.hasNextPage && (
        <AppButton
          title="加载更多"
          disabled={list.isFetching}
          onPress={() => list.fetchNextPage()}
        />
      )}
      <BottomSheetModal
        visible={!!panel}
        dismissible={!busy}
        title={panel?.kind === 'delete' ? '确认删除渠道' : '渠道测活'}
        subtitle={panel?.c.name}
        onClose={() => P(null)}
      >
        {panel && (
          <>
            {panel.kind === 'test' ? (
              <>
                <FormField
                  label="指定模型（可选）"
                  value={model}
                  onChangeText={M}
                />
                {panel.c.modelList.map((m, i) => (
                  <FilterChip
                    key={i}
                    label={m}
                    active={model === m}
                    onPress={() => M(m)}
                  />
                ))}
              </>
            ) : (
              <Text>永久删除 #{panel.c.id}？此操作不可撤销。</Text>
            )}
            {notice && <AlertBanner message={notice} onDismiss={() => N('')} />}
            <AppButton
              variant={panel.kind === 'delete' ? 'danger' : 'primary'}
              loading={busy}
              title={panel.kind === 'delete' ? '确认删除' : '开始测活'}
              onPress={() => action.mutate(panel)}
            />
          </>
        )}
      </BottomSheetModal>
      <BottomSheetModal
        visible={!!rawBalance}
        title="上游余额原文"
        onClose={() => setRawBalance('')}
      >
        <Text selectable>{rawBalance}</Text>
      </BottomSheetModal>
    </ScreenShell>
  );
}
