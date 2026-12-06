import {
  SectionCard,
  AppButton,
  FormField,
  SearchBar,
  FilterChip,
  SegmentedControl,
  BottomSheetModal,
} from '@/src/components/ui';
import { BodyText as Text } from '@/src/components/ui/body-text';
import { useState } from 'react';

import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { useSnapshot } from 'valtio';
import { adminConfigState } from '../../src/store/admin-config';
import { ScreenShell } from '../../src/components/screen-shell';

import { useDebouncedValue } from '../../src/hooks/use-debounced-value';
import { userKey, listUsers } from '../../src/services/user';
import {
  redemptionKey,
  listCodes,
  createCodes,
  deleteCode,
  toggleCode,
  statusName,
  copyText,
} from '../../src/services/redemption';
import { writePolicy } from '../../src/services/asset-page';
import { formatQuota } from '../../src/lib/quota';
import type {
  NewApiServerConfig,
  NewApiUser,
  NewApiRedemption,
} from '../../src/types/newapi';
export default function Assets() {
  const st = useSnapshot(adminConfigState),
    s = st.accounts.find((a) => a.id === st.activeAccountId);
  return s ? <Page key={s.id} s={s} /> : null;
}
function Page({ s }: { s: NewApiServerConfig }) {
  const [codes, tab] = useState(false),
    [search, S] = useState(''),
    [panel, P] = useState<'new' | 'keys' | number | null>(null),
    [keys, K] = useState<string[]>([]),
    [name, N] = useState(''),
    [usd, A] = useState(''),
    [count, C] = useState('1'),
    [notice, M] = useState('');
  const k = useDebouncedValue(search.trim()),
    cache = useQueryClient();
  const q = useInfiniteQuery({
    queryKey: [...(codes ? redemptionKey(s.id) : userKey(s.id)), 'list', k],
    initialPageParam: 1,
    queryFn: async ({
      pageParam,
    }): Promise<{
      items: (NewApiUser | NewApiRedemption)[];
      total?: number;
    }> => (codes ? listCodes(s, k, pageParam) : listUsers(s, k, pageParam)),
    getNextPageParam: (last, pages) => {
      const prev = new Set(
        pages.slice(0, -1).flatMap((p) => p.items.map((x) => x.id)),
      );
      const all = new Set([...prev, ...last.items.map((x) => x.id)]);
      return all.size === prev.size ||
        (last.total !== undefined && all.size >= last.total)
        ? undefined
        : pages.length + 1;
    },
  });
  const w = useMutation({
    ...writePolicy,
    mutationFn: async (op: {
      kind: 'new' | 'toggle' | 'delete';
      id?: number;
      status?: number;
    }) => {
      if (op.kind === 'new') return createCodes(s, name, usd, Number(count));
      if (op.kind === 'toggle') await toggleCode(s, op.id!, op.status!);
      else await deleteCode(s, op.id!);
      return null;
    },
    onSuccess: (r) => {
      M('');
      if (r) {
        K(r);
        P('keys');
        N('');
        A('');
        C('1');
      } else P(null);
    },
    onError: (e) => M(`${e.message}。请核对记录，不要重复提交。`),
    onSettled: () => cache.invalidateQueries({ queryKey: redemptionKey(s.id) }),
  });
  const close = () => {
    P(null);
    K([]);
    M('');
  };
  async function copy(v: string) {
    try {
      M((await Clipboard.setStringAsync(v)) ? '已复制' : '复制失败');
    } catch {
      M('复制失败');
    }
  }
  const rows = [
    ...new Map(
      q.data?.pages.flatMap((p) => p.items.map((x) => [x.id, x] as const)),
    ).values(),
  ];
  return (
    <ScreenShell
      title="用户与资产"
      subtitle={s.name}
      right={<FilterChip label="分组" onPress={() => router.push('/groups')} />}
    >
      <SegmentedControl
        value={codes ? 1 : 0}
        disabled={w.isPending}
        options={[
          { value: 0, label: '用户管理' },
          { value: 1, label: '兑换码' },
        ]}
        onChange={(v) => {
          tab(!!v);
          S('');
          M('');
        }}
      />
      <SearchBar
        accessibilityLabel="关键词"
        placeholder="搜索关键词"
        value={search}
        onChangeText={S}
      />
      {codes && (
        <AppButton
          title="新建兑换码"
          onPress={() => {
            M('');
            P('new');
          }}
        />
      )}
      <Text>
        {q.error?.message ||
          notice ||
          (q.isLoading ? '加载中…' : rows.length ? '' : '无匹配记录')}
      </Text>
      {rows.map((r) =>
        'username' in r ? (
          <SectionCard
            key={r.id}
            showChevron
            onPress={() =>
              router.push({
                pathname: '/users/[id]',
                params: { id: r.id, siteId: s.id },
              })
            }
            title={r.display_name || r.username}
            meta={`${r.display_name && r.display_name !== r.username ? r.username + ' · ' : ''}#${r.id} · ${r.group}`}
            badge={r.status === 1 ? '启用' : '禁用'}
          >
            <Text>
              {r.role === 100
                ? 'Root'
                : r.role === 10
                  ? '管理员'
                  : r.role === 1
                    ? '普通用户'
                    : `角色 ${r.role}`}{' '}
              · 请求 {r.request_count}
            </Text>
            <Text>
              剩余 {formatQuota(r.quota, s.quotaPerUnit, s.currencySymbol)} ·
              已用 {formatQuota(r.used_quota, s.quotaPerUnit, s.currencySymbol)}
            </Text>
          </SectionCard>
        ) : (
          <SectionCard
            key={r.id}
            title={r.name}
            meta={`#${r.id} · ${formatQuota(r.quota, s.quotaPerUnit, s.currencySymbol)}`}
            badge={statusName(r.status)}
          >
            <AppButton
              disabled={!r.key}
              title="复制兑换码"
              onPress={() => copy(r.key)}
            />
            <AppButton
              disabled={w.isPending || ![1, 2].includes(r.status)}
              title={r.status === 1 ? '禁用' : '启用'}
              onPress={() =>
                w.mutate({ kind: 'toggle', id: r.id, status: r.status })
              }
            />
            <AppButton
              title="删除"
              disabled={w.isPending}
              onPress={() => {
                M('');
                P(r.id);
              }}
            />
          </SectionCard>
        ),
      )}
      {q.hasNextPage && (
        <AppButton
          title="加载更多"
          disabled={q.isFetching}
          onPress={() => q.fetchNextPage()}
        />
      )}
      <BottomSheetModal
        visible={panel !== null}
        dismissible={!w.isPending}
        title={
          panel === 'new'
            ? '新建兑换码'
            : panel === 'keys'
              ? '已生成兑换码'
              : '确认删除'
        }
        onClose={close}
      >
        {panel === 'new' ? (
          <>
            <Text>新建兑换码</Text>
            {[
              [name, N, '名称'],
              [usd, A, `单码金额（${s.currencySymbol ?? '$'}）`],
              [count, C, '数量（1–100）'],
            ].map(([val, set, label]) => (
              <FormField
                key={String(label)}
                placeholder={String(label)}
                label={String(label)}
                value={String(val)}
                editable={!w.isPending}
                onChangeText={set as (v: string) => void}
              />
            ))}
            <AppButton
              title="生成"
              disabled={w.isPending}
              onPress={() => w.mutate({ kind: 'new' })}
            />
          </>
        ) : panel === 'keys' ? (
          <>
            <Text>已生成 {keys.length} 个兑换码</Text>
            <Text selectable>{copyText(keys)}</Text>
            <AppButton
              title="一键复制全部"
              onPress={() => copy(copyText(keys))}
            />
          </>
        ) : typeof panel === 'number' ? (
          <>
            <Text>确认删除兑换码 #{panel}？此操作不可撤回。</Text>
            <AppButton
              disabled={w.isPending}
              title="确认删除"
              onPress={() => w.mutate({ kind: 'delete', id: panel })}
            />
          </>
        ) : null}
        <Text accessibilityLiveRegion="polite">{notice}</Text>
      </BottomSheetModal>
    </ScreenShell>
  );
}
