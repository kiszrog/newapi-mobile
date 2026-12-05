import { formatAmount } from '../../src/lib/quota';
import { useState } from 'react';
import {
  Button,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useSnapshot } from 'valtio';
import { ScreenShell } from '../../src/components/screen-shell';
import { ListCard } from '../../src/components/list-card';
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
function Chip({
  label,
  active,
  press,
}: {
  label: string;
  active: boolean;
  press: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={press}
      style={{
        padding: 8,
        backgroundColor: active ? '#dbeafe' : '#f2f4f7',
        borderRadius: 6,
      }}
    >
      <Text>{label}</Text>
    </Pressable>
  );
}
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
          <Chip key={v} label={l} active={v === type} press={() => T(v)} />
        ))}
      </View>
      <View style={chips}>
        {(
          [
            [1, '近 1 小时'],
            [24, '24H'],
            [168, '7D'],
            [0, '全部时间'],
          ] as const
        ).map(([v, l]) => (
          <Chip
            key={v}
            label={l}
            active={v === hours}
            press={() => {
              H(v);
              N(Date.now());
            }}
          />
        ))}
      </View>
      <Button
        title={expanded ? '收起搜索条件' : '展开搜索条件'}
        onPress={() => X(!expanded)}
      />
      {expanded && (
        <>
          {(Object.keys(fields) as (keyof typeof fields)[]).map((k) => (
            <TextInput
              key={k}
              accessibilityLabel={fields[k]}
              placeholder={fields[k]}
              autoCapitalize="none"
              keyboardType={k === 'channel' ? 'numeric' : 'default'}
              value={form[k]}
              onChangeText={(v) => F({ ...form, [k]: v })}
              style={{
                padding: 8,
                borderBottomWidth: 1,
                borderColor: '#cbd5e1',
              }}
            />
          ))}
          <Button title="重置搜索条件" onPress={() => F(blank)} />
        </>
      )}
      {!valid && <Text>渠道 ID 必须是正整数</Text>}
      {q.error && <Text>{q.error.message}</Text>}
    </View>
  );
  return (
    <ScreenShell
      title="全站日志"
      subtitle={site.name}
      scroll={false}
      bottomInsetClassName="pb-2"
      contentGapClassName="mt-2 flex-1"
    >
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
            <ListCard
              title={i.model_name || i.typeLabel}
              meta={i.displayTime}
              badge={i.typeLabel}
              badgeTone={i.type === 5 ? 'danger' : 'default'}
            >
              <Text>
                {i.username || '—'} · 渠道 #{i.channel} {i.channel_name || ''}
              </Text>
              <Text>
                {formatAmount(i.amountUsd, site.currencySymbol, 6)} · P{' '}
                {i.prompt_tokens ?? 0} / C {i.completion_tokens ?? 0}
              </Text>
              <Text>
                耗时 {i.use_time ?? '—'} · {i.is_stream ? '流式' : '非流式'}
              </Text>
            </ListCard>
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
            <Button
              title="加载更多"
              disabled={q.isFetching}
              onPress={() => q.fetchNextPage()}
            />
          ) : null
        }
      />
      <Modal visible={!!detail} transparent onRequestClose={() => D(null)}>
        {detail && (
          <View
            style={{
              flex: 1,
              justifyContent: 'flex-end',
              backgroundColor: '#0006',
            }}
          >
            <View
              style={{
                maxHeight: '88%',
                padding: 18,
                backgroundColor: 'white',
                gap: 8,
              }}
            >
              <Text>
                {detail.typeLabel}日志 #{detail.id}
              </Text>
              <ScrollView>
                <Text selectable>令牌：{detail.token_name || '—'}</Text>
                <Text selectable>{detail.content || '（无正文）'}</Text>
                <Text selectable>
                  {detail.metadata
                    ? JSON.stringify(detail.metadata, null, 2)
                    : '无可解析的扩展信息'}
                </Text>
              </ScrollView>
              <Text accessibilityLiveRegion="polite">{notice}</Text>
              <Button
                title="复制完整详情"
                onPress={() => copy(JSON.stringify(detail, null, 2))}
              />
              <Button
                title="复制原文"
                disabled={!detail.content}
                onPress={() => copy(detail.content)}
              />
              <Button title="关闭" onPress={() => D(null)} />
            </View>
          </View>
        )}
      </Modal>
    </ScreenShell>
  );
}
