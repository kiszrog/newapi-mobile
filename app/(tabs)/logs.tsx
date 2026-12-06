import { useLocalSearchParams } from 'expo-router';
import {
  SectionCard,
  AppButton,
  FormField,
  FilterChip,
  SegmentedControl,
  BottomSheetModal,
} from '@/src/components/ui';
import { BodyText as Text } from '@/src/components/ui/body-text';
import { formatAmount } from '../../src/lib/quota';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useSnapshot } from 'valtio';
import { ScreenShell } from '../../src/components/screen-shell';

import { adminConfigState } from '../../src/store/admin-config';
import { useDebouncedValue } from '../../src/hooks/use-debounced-value';
import {
  listLogs,
  logKey,
  nextLogPage,
  validChannel,
  type LogFilters,
} from '../../src/services/log';
import type { NewApiServerConfig, LogViewModel } from '../../src/types/newapi';
const blank = {
  keyword: '',
  username: '',
  model_name: '',
  token_name: '',
  channel: '',
};
const fields = {
  keyword: '关键词',
  username: '用户名',
  model_name: '模型名',
  token_name: '令牌名',
  channel: '渠道 ID',
};
export default function Logs() {
  const s = useSnapshot(adminConfigState);
  const site = s.accounts.find((x) => x.id === s.activeAccountId);
  return site ? <Feed key={site.id} site={site} /> : null;
}
function Feed({ site }: { site: NewApiServerConfig }) {
  const [form, F] = useState(blank),
    [expanded, X] = useState(false),
    [type, T] = useState<LogFilters['type']>(0),
    [hours, H] = useState(24),
    [now, N] = useState(Date.now),
    [detail, D] = useState<LogViewModel | null>(null),
    [notice, M] = useState('');
  const route = useLocalSearchParams<{
    type?: string;
    hours?: string;
    endMs?: string;
  }>();
  useEffect(() => {
    const h = Number(route.hours),
      end = Number(route.endMs);
    if (
      route.type === '5' &&
      [1, 24, 168, 720].includes(h) &&
      Number.isSafeInteger(end) &&
      end > 0
    ) {
      T(5);
      H(h);
      N(end);
      F(blank);
    }
  }, [route.type, route.hours, route.endMs]);
  const debounced = useDebouncedValue(form);
  const filters: LogFilters = {
    ...debounced,
    type,
    ...(hours ? { startMs: now - hours * 3600000, endMs: now } : {}),
  };
  const valid = validChannel(form.channel) && validChannel(filters.channel);
  const q = useInfiniteQuery({
    queryKey: logKey(site.id, filters),
    enabled: valid,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => listLogs(site, filters, pageParam),
    getNextPageParam: nextLogPage,
  });
  const items = [
    ...new Map(
      q.data?.pages.flatMap((p) => p.items.map((i) => [i.id, i] as const)),
    ).values(),
  ];
  async function copy(value: string) {
    try {
      const ok = await Clipboard.setStringAsync(value);
      M(ok ? '已复制' : '复制未成功');
    } catch {
      M('复制失败，可长按选择文本');
    }
  }
  const chips = { flexDirection: 'row', flexWrap: 'wrap', gap: 6 } as const;
  const header = (
    <View style={{ gap: 8, paddingVertical: 8 }}>
      <View style={chips}>
        {(
          [
            [0, '全部'],
            [2, '消费'],
            [5, '错误'],
            [1, '充值'],
            ['administrative', '系统与管理'],
          ] as const
        ).map(([v, l]) => (
          <FilterChip
            key={v}
            label={l}
            active={v === type}
            onPress={() => T(v)}
          />
        ))}
      </View>
      <SegmentedControl
        value={hours}
        options={[
          { value: 1, label: '1H' },
          { value: 24, label: '24H' },
          { value: 168, label: '7D' },
          { value: 720, label: '30D' },
          { value: 0, label: '全部' },
        ]}
        onChange={(v) => {
          H(v);
          N(Date.now());
        }}
      />
      <AppButton
        size="sm"
        style={{ alignSelf: 'flex-start' }}
        title={expanded ? '收起搜索条件' : '展开搜索条件'}
        onPress={() => X(!expanded)}
      />
      {expanded && (
        <>
          {(Object.keys(fields) as (keyof typeof fields)[]).map((k) => (
            <FormField
              key={k}
              label={fields[k]}
              placeholder={fields[k]}
              keyboardType={k === 'channel' ? 'numeric' : 'default'}
              value={form[k]}
              onChangeText={(v) => F({ ...form, [k]: v })}
            />
          ))}
          <AppButton title="重置搜索条件" onPress={() => F(blank)} />
        </>
      )}
      {!valid && <Text>渠道 ID 必须是正整数</Text>}
      {q.error && <Text>{q.error.message}</Text>}
    </View>
  );
  return (
    <ScreenShell title="全站日志" subtitle={site.name} scroll={false}>
      <FlatList
        data={valid ? items : []}
        keyExtractor={(i) => String(i.id)}
        ListHeaderComponent={header}
        refreshing={q.isRefetching}
        onRefresh={() => {
          if (valid) {
            if (hours) N(Date.now());
            else void q.refetch();
          }
        }}
        renderItem={({ item: i }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              D(i);
              M('');
            }}
            style={{ marginBottom: 6 }}
          >
            <SectionCard
              title={i.model_name || i.typeLabel}
              meta={i.displayTime}
              badge={i.typeLabel}
              badgeTone={i.type === 5 ? 'danger' : 'muted'}
            >
              <Text>
                {i.username || '—'} · 渠道 #{i.channel} {i.channel_name || ''}
              </Text>
              {i.topup ? (
                <>
                  <Text style={{ fontWeight: 'bold', fontSize: 18 }}>
                    {i.topup.credit === null
                      ? '未记录到账额度'
                      : formatAmount(i.topup.credit, site.currencySymbol, 6)}
                  </Text>
                  <Text>
                    {i.topup.description}
                    {i.topup.paid !== null
                      ? ` · 实付 ${i.topup.paid}`
                      : ' · 实付未记录'}
                  </Text>
                </>
              ) : (
                <>
                  {' '}
                  <Text>
                    {formatAmount(i.amountUsd, site.currencySymbol, 6)} · P{' '}
                    {i.prompt_tokens ?? 0} / C {i.completion_tokens ?? 0}
                  </Text>
                  <Text>
                    耗时 {i.use_time ?? '—'} · {i.is_stream ? '流式' : '非流式'}
                  </Text>
                </>
              )}
            </SectionCard>
          </Pressable>
        )}
        ListEmptyComponent={
          valid ? (
            <Text>
              {q.isLoading
                ? '正在加载…'
                : q.hasNextPage
                  ? '本页暂无匹配，继续加载下一页'
                  : q.isError
                    ? '加载失败'
                    : '暂无匹配日志'}
            </Text>
          ) : null
        }
        ListFooterComponent={
          valid && q.hasNextPage ? (
            <AppButton
              title="加载更多"
              disabled={q.isFetching}
              onPress={() => q.fetchNextPage()}
            />
          ) : null
        }
      />
      <BottomSheetModal
        visible={!!detail}
        title={`${detail?.typeLabel ?? ''}日志 #${detail?.id ?? ''}`}
        onClose={() => D(null)}
      >
        {detail && (
          <>
            <Text selectable>令牌：{detail.token_name || '—'}</Text>
            <Text selectable>{detail.content || '（无正文）'}</Text>
            <Text selectable>
              {detail.metadata
                ? JSON.stringify(detail.metadata, null, 2)
                : '无可解析的扩展信息'}
            </Text>

            <Text accessibilityLiveRegion="polite">{notice}</Text>
            <AppButton
              title="复制完整详情"
              onPress={() => copy(JSON.stringify(detail, null, 2))}
            />
            <AppButton
              title="复制原文"
              disabled={!detail.content}
              onPress={() => copy(detail.content)}
            />
          </>
        )}
      </BottomSheetModal>
    </ScreenShell>
  );
}
