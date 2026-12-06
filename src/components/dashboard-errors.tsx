import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { errorRoute, recentErrors } from '../services/overview';
import { groupErrors } from '../services/live-log';
import {
  SectionCard,
  FilterChip,
  StatusBadge,
  AppButton,
  SegmentedControl,
  HorizontalChipBar,
  BottomSheetModal,
} from './ui';
import { BodyText as Text } from './ui/body-text';
import type { NewApiServerConfig, LogViewModel } from '../types/newapi';
export function DashboardErrors({
  site,
  hours,
  end,
}: {
  site: NewApiServerConfig;
  hours: number;
  end: number;
}) {
  const q = useQuery({
      queryKey: ['dashboard-errors', site.id, hours, end],
      queryFn: () => recentErrors(site, hours, end),
    }),
    [dim, S] = useState<'category' | 'code'>('category'),
    [tag, T] = useState(''),
    [detail, D] = useState<LogViewModel | null>(null),
    [msg, M] = useState('');
  const groups = groupErrors(q.data?.items ?? [], dim);
  function row(r: LogViewModel) {
    return (
      <SectionCard
        key={r.id}
        title={`${r.model_name || '未知模型'} · ${r.displayTime}`}
        meta={`#${r.channel} ${r.channel_name ?? ''} · ${r.username || '—'}`}
        onPress={() => {
          M('');
          D(r);
        }}
        showChevron
      >
        <Text numberOfLines={2}>{r.content}</Text>
      </SectionCard>
    );
  }
  return (
    <SectionCard
      title="错误记录"
      meta="当前时间窗最近一页"
      right={
        <FilterChip
          label="查看全部 ›"
          onPress={() => router.push(errorRoute(hours, end))}
        />
      }
    >
      <SegmentedControl
        value={dim}
        options={[
          { value: 'category', label: '按错误类别' },
          { value: 'code', label: '按错误代码' },
        ]}
        onChange={(v) => {
          S(v);
          T('');
        }}
      />
      {q.error && <Text>{q.error.message}</Text>}
      <HorizontalChipBar>
        {groups.map(([k, rows]) => (
          <Pressable key={k} accessibilityRole="button" onPress={() => T(k)}>
            <StatusBadge
              label={`${k} · ${rows.length}`}
              tone={
                /5\d\d|5xx|异常/.test(k)
                  ? 'danger'
                  : /429|限流|超时|额度/.test(k)
                    ? 'warning'
                    : k === '其他失败' || k === '无状态码'
                      ? 'muted'
                      : 'info'
              }
            />
          </Pressable>
        ))}
      </HorizontalChipBar>
      {q.data?.recent.map(row)}
      {q.data && !groups.length && <Text>此时间窗暂无错误</Text>}
      <BottomSheetModal
        visible={!!tag || !!detail}
        title={detail ? '错误详情' : tag}
        onClose={() => {
          D(null);
          T('');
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
            {!!tag && <AppButton title="返回分类" onPress={() => D(null)} />}
          </>
        ) : (
          groups.find(([k]) => k === tag)?.[1].map(row)
        )}
      </BottomSheetModal>
    </SectionCard>
  );
}
