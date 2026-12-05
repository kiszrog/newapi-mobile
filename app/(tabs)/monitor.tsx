import { Button, Text, View } from 'react-native';
import { useState } from 'react';
import { useSnapshot } from 'valtio';
import { useQuery } from '@tanstack/react-query';
import { adminConfigState, switchSite } from '../../src/store/admin-config';
import { getStatus } from '../../src/services/status';
import { overview, channelHealth } from '../../src/services/overview';
import { formatQuota, resolveCurrency } from '../../src/lib/quota';
import { ScreenShell } from '../../src/components/screen-shell';
import { StatCard } from '../../src/components/stat-card';
import { BarChartCard } from '../../src/components/bar-chart-card';
import { LineTrendChart } from '../../src/components/line-trend-chart';
import type { NewApiServerConfig } from '../../src/types/newapi';
export default function Monitor() {
  const s = useSnapshot(adminConfigState);
  const site = s.accounts.find((x) => x.id === s.activeAccountId);
  return site ? <Dashboard key={site.id} site={site} /> : null;
}
function Dashboard({ site }: { site: NewApiServerConfig }) {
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
      refreshing={[data, health, status].some((q) => q.isFetching)}
      onRefresh={async () => {
        await Promise.all([data.refetch(), health.refetch(), status.refetch()]);
      }}
    >
      <View>
        {accounts.map((a) => (
          <Button
            key={a.id}
            disabled={a.id === site.id}
            title={a.name}
            onPress={() => switchSite(a.id).catch((e) => E(e.message))}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row' }}>
        {[1, 7, 30].map((d) => (
          <Button
            key={d}
            disabled={days === d}
            title={d === 1 ? '24H' : `${d}D`}
            onPress={() => R(d)}
          />
        ))}
      </View>
      {[err, status.error?.message, data.error?.message, health.error?.message]
        .filter(Boolean)
        .map((m, i) => (
          <Text key={i}>{m}</Text>
        ))}
      <StatCard
        label="区间总消耗"
        value={result ? money(result.stat.quota) : '—'}
      />
      <StatCard
        label="RPM / TPM"
        value={
          result ? `${result.stat.rpm ?? '—'} / ${result.stat.tpm ?? '—'}` : '—'
        }
      />
      <StatCard
        label="启用 / 手动禁用"
        value={counts ? `${counts[1]} / ${counts[2]}` : '—'}
      />
      <StatCard label="自动熔断" value={counts ? String(counts[3]) : '—'} />
      {result && (
        <>
          <LineTrendChart
            title="消耗趋势"
            subtitle={site.name}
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
