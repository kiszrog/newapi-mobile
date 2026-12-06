import {
  FilterChip,
  SegmentedControl,
  BottomSheetModal,
  KpiCard,
} from '@/src/components/ui';
import { BodyText as Text } from '@/src/components/ui/body-text';
import { View } from 'react-native';
import { useState } from 'react';
import { useSnapshot } from 'valtio';
import { useQuery } from '@tanstack/react-query';
import { adminConfigState, switchSite } from '../../src/store/admin-config';
import { getStatus } from '../../src/services/status';
import { overview, channelHealth } from '../../src/services/overview';
import { formatQuota, resolveCurrency } from '../../src/lib/quota';
import { ScreenShell } from '../../src/components/screen-shell';

import { BarChartCard } from '../../src/components/bar-chart-card';
import { LineTrendChartV2 } from '../../src/components/line-trend-chart';
import type { NewApiServerConfig } from '../../src/types/newapi';
export default function Monitor() {
  const s = useSnapshot(adminConfigState);
  const site = s.accounts.find((x) => x.id === s.activeAccountId);
  return site ? <Dashboard key={site.id} site={site} /> : null;
}
function Dashboard({ site }: { site: NewApiServerConfig }) {
  const [switching, setSwitching] = useState(false);
  const [days, R] = useState(1),
    [err, E] = useState('');
  const { accounts } = useSnapshot(adminConfigState);
  const status = useQuery({
    queryKey: ['status', site.id],
    queryFn: () => getStatus(site),
    refetchOnMount: 'always',
  });
  const data = useQuery({
    queryKey: ['dashboard', site.id, days],
    queryFn: () => overview(site, days),
  });
  const health = useQuery({
    queryKey: ['channel-health', site.id],
    queryFn: () => channelHealth(site),
  });
  const money = (n: number) =>
    formatQuota(
      n,
      status.data?.quota_per_unit ?? site.quotaPerUnit,
      resolveCurrency(status.data, site.currencySymbol),
    );
  const result = data.data;
  const counts = health.data;
  return (
    <ScreenShell
      title="概览"
      subtitle={site.name}
      right={
        <FilterChip
          label={site.name}
          chevron
          onPress={() => setSwitching(true)}
        />
      }
      refreshing={[data, health, status].some((q) => q.isFetching)}
      onRefresh={async () => {
        await Promise.all([data.refetch(), health.refetch(), status.refetch()]);
      }}
    >
      <BottomSheetModal
        visible={switching}
        title="切换站点"
        onClose={() => setSwitching(false)}
      >
        {accounts.map((a) => (
          <FilterChip
            key={a.id}
            label={a.name}
            active={a.id === site.id}
            onPress={() => {
              setSwitching(false);
              void switchSite(a.id).catch((e) => E(e.message));
            }}
          />
        ))}
      </BottomSheetModal>
      <SegmentedControl
        options={[
          { value: 1, label: '24H' },
          { value: 7, label: '7D' },
          { value: 30, label: '30D' },
        ]}
        value={days}
        onChange={R}
      />
      {[err, status.error?.message, data.error?.message, health.error?.message]
        .filter(Boolean)
        .map((m, i) => (
          <Text key={i}>{m}</Text>
        ))}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <KpiCard
          label="区间总消耗"
          value={result ? money(result.stat.quota) : '—'}
        />
        <KpiCard
          label="RPM / TPM"
          value={
            result
              ? `${result.stat.rpm ?? '—'} / ${result.stat.tpm ?? '—'}`
              : '—'
          }
        />
        <KpiCard
          label="启用 / 手动禁用"
          value={counts ? `${counts[1]} / ${counts[2]}` : '—'}
        />
        <KpiCard
          highlight={(counts?.[3] ?? 0) > 0 ? 'danger' : 'none'}
          label="自动熔断"
          value={counts ? String(counts[3]) : '—'}
        />
      </View>
      {result && (
        <>
          <LineTrendChartV2
            title="消耗趋势"
            rangeMode={days === 1 ? '24h' : days === 7 ? '7d' : '30d'}
            points={result.points}
            formatValue={money}
          />
          <BarChartCard
            title="热点模型"
            subtitle="按区间消耗排序"
            items={result.models}
            formatValue={money}
          />
        </>
      )}
    </ScreenShell>
  );
}
