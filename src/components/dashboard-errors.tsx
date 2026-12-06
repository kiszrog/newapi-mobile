import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {
  errorRoute,
  recentErrors,
  groupSummary,
  channelErrorRate,
} from '../services/overview';
import {
  SectionCard,
  FilterChip,
  AppButton,
  SegmentedControl,
  BottomSheetModal,
} from './ui';
import { BodyText as Text } from './ui/body-text';
import { useTheme } from '../theme/theme-store';
import type { NewApiServerConfig, LogViewModel } from '../types/newapi';
type Props = { site: NewApiServerConfig; hours: number; end: number };
type Selection = { title: string; rows: LogViewModel[] };
function Bar({ fraction, color }: { fraction: number; color: string }) {
  const { palette } = useTheme();
  return (
    <View style={{ height: 3, backgroundColor: palette.surfaceSoft }}>
      <View
        style={{
          height: 3,
          width: `${Math.min(100, fraction * 100)}%`,
          backgroundColor: color,
        }}
      />
    </View>
  );
}
function RateRow({
  site,
  hours,
  end,
  id,
  rows,
  open,
}: Props & { id: number; rows: LogViewModel[]; open: () => void }) {
  const { palette } = useTheme();
  const q = useQuery({
    queryKey: ['channel-error-rate', site.id, id, hours, end],
    queryFn: () => channelErrorRate(site, id, hours, end),
    retry: false,
  });
  const x = q.data;
  if (x?.errors === 0) return null;
  const color =
    !x || x.rate === null
      ? palette.muted
      : x.rate >= 0.2
        ? palette.danger
        : x.rate >= 0.05
          ? palette.warning
          : palette.muted;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={open}
      style={{ minHeight: 44, justifyContent: 'center', gap: 2 }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
        }}
      >
        <Text numberOfLines={1} style={{ flex: 1 }}>
          {rows[0].channel_name || '渠道'} #{id}
        </Text>
        <Text style={{ color, fontVariant: ['tabular-nums'] }}>
          {x?.rate != null ? `${(x.rate * 100).toFixed(1)}%` : '—'} ›
        </Text>
      </View>
      <Text style={{ fontSize: 11 }}>
        {x
          ? `错 ${x.errors} / 总 ${x.total}${x.low ? ' · 低样本' : ''}`
          : q.isError
            ? '计数不可用'
            : '正在读取计数…'}
      </Text>
      <Bar fraction={x?.rate ?? 0} color={color} />
    </Pressable>
  );
}
export function DashboardErrors({ site, hours, end }: Props) {
  const { palette } = useTheme();
  const [mode, S] = useState<'category' | 'code' | 'channel'>('category'),
    [expanded, X] = useState(false),
    [selected, T] = useState<Selection | null>(null),
    [detail, D] = useState<LogViewModel | null>(null),
    [msg, M] = useState('');
  const q = useQuery({
    queryKey: ['dashboard-errors', site.id, hours, end],
    queryFn: () => recentErrors(site, hours, end),
  });
  const data = q.data;
  const groups = (mode === 'code' ? data?.byCode : data?.byCategory) ?? [];
  return (
    <SectionCard
      title="错误诊断"
      meta={
        mode === 'channel'
          ? '按样本中有错的渠道 · 窗口内精确计数'
          : `当前时间窗最近一页 · ${data?.sampleSize ?? '—'} 条错误样本`
      }
      right={
        <FilterChip
          label="查看全部 ›"
          onPress={() => router.push(errorRoute(hours, end))}
        />
      }
    >
      <SegmentedControl
        value={mode}
        options={[
          { value: 'category', label: '按类别' },
          { value: 'code', label: '按错误码' },
          { value: 'channel', label: '按渠道' },
        ]}
        onChange={S}
      />
      {q.error && <Text>{q.error.message}</Text>}
      {mode === 'channel' ? (
        <>
          {(expanded ? data?.channels : data?.channels.slice(0, 5))?.map(
            ([id, rows]) => (
              <RateRow
                key={id}
                site={site}
                hours={hours}
                end={end}
                id={id}
                rows={rows}
                open={() => T({ title: `渠道 #${id} · 本页匹配`, rows })}
              />
            ),
          )}
          {data && data.channels.length > 5 && (
            <AppButton
              size="sm"
              title={
                expanded ? '收起' : `展开全部 ${data.channels.length} 个渠道`
              }
              onPress={() => X(!expanded)}
            />
          )}
          {data && !data.channels.length && (
            <Text>样本中没有可归属到渠道的错误</Text>
          )}
        </>
      ) : (
        groups.map(([name, rows]) => {
          const x = groupSummary(rows, data!.sampleSize);
          const tone = /5\d\d|5xx|无可用/.test(name)
            ? 'danger'
            : /429|限流|超时|额度|504/.test(name)
              ? 'warning'
              : name === '其他失败' || name === '无状态码'
                ? 'muted'
                : 'info';
          return (
            <SectionCard
              key={name}
              title={name}
              badge={`${rows.length} 条 · ${(100 * x.fraction).toFixed(1)}%`}
              accentTone={tone}
              badgeTone={tone}
              showChevron
              onPress={() => T({ title: name, rows })}
            >
              <Text numberOfLines={2}>涉及渠道：{x.channels.join('、')}</Text>
              <Text numberOfLines={1}>
                高频模型：{x.models.join('、') || '未记录'}
              </Text>
              <Text numberOfLines={2}>{x.summary || '无错误摘要'}</Text>
              <Bar
                fraction={x.fraction}
                color={tone === 'muted' ? palette.muted : palette[tone]}
              />
            </SectionCard>
          );
        })
      )}
      {mode !== 'channel' && data && !groups.length && (
        <Text>当前时间窗暂无错误</Text>
      )}
      <BottomSheetModal
        visible={!!selected}
        title={detail ? '完整错误详情' : (selected?.title ?? '诊断')}
        onClose={() => {
          D(null);
          T(null);
          M('');
        }}
      >
        {detail ? (
          <>
            <Text selectable>{detail.content}</Text>
            <Text selectable>
              {detail.metadata
                ? JSON.stringify(detail.metadata, null, 2)
                : detail.other || '无扩展数据'}
            </Text>
            <AppButton
              title="复制完整详情"
              onPress={() =>
                Clipboard.setStringAsync(JSON.stringify(detail, null, 2)).then(
                  (ok) => M(ok ? '已复制' : '复制失败'),
                  () => M('复制失败'),
                )
              }
            />
            <Text>{msg}</Text>
            <AppButton title="返回匹配记录" onPress={() => D(null)} />
          </>
        ) : (
          selected?.rows.map((r) => (
            <SectionCard
              key={r.id}
              title={r.model_name || '未知模型'}
              meta={`#${r.channel} ${r.channel_name ?? ''} · ${r.displayTime}`}
              showChevron
              onPress={() => {
                D(r);
                M('');
              }}
            >
              <Text numberOfLines={2}>{r.content}</Text>
            </SectionCard>
          ))
        )}
      </BottomSheetModal>
    </SectionCard>
  );
}
