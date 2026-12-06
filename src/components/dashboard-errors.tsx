import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { errorRoute, recentErrors } from '../services/overview';
import {
  SectionCard,
  FilterChip,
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
    [detail, D] = useState<LogViewModel | null>(null);
  return (
    <SectionCard
      title="错误记录"
      meta="按当前时间窗最近一页聚合"
      right={
        <FilterChip
          label="查看全部 ›"
          onPress={() => router.push(errorRoute(hours, end))}
        />
      }
    >
      {q.error && <Text>{q.error.message}</Text>}
      {q.data && (
        <>
          <HorizontalChipBar>
            {q.data.counts.map(([tag, n]) => (
              <Text key={tag}>
                {tag} × {n}
              </Text>
            ))}
          </HorizontalChipBar>
          {q.data.recent.map((r) => (
            <SectionCard
              key={r.id}
              title={r.model_name || '错误'}
              meta={r.displayTime}
              showChevron
              onPress={() => D(r)}
            />
          ))}
          {!q.data.recent.length && <Text>此时间窗暂无错误</Text>}
        </>
      )}
      <BottomSheetModal
        visible={!!detail}
        title="错误详情"
        onClose={() => D(null)}
      >
        <Text selectable>{detail?.content}</Text>
        <Text selectable>{JSON.stringify(detail, null, 2)}</Text>
      </BottomSheetModal>
    </SectionCard>
  );
}
