import { groupErrors } from './live-log';
import { newApiRequest } from '../lib/newApiClient';
import {
  buildPageParams,
  normalizePagedResult,
  seconds,
} from '../lib/pagination';
import type {
  LogViewModel,
  NewApiServerConfig,
  NewApiChannel,
  NewApiLogStat,
  NewApiDataPoint,
} from '../types/newapi';
export async function channelHealth(s: NewApiServerConfig) {
  const counts = [0, 0, 0, 0],
    seen = new Set<number>();
  for (let page = 1; ; page++) {
    const raw = await newApiRequest<unknown>(
      s,
      '/api/channel/?' + buildPageParams(page, 100, s.pageIndexBase),
    );
    const { items, total } = normalizePagedResult<NewApiChannel>(raw);
    const before = seen.size;
    for (const c of items)
      if (!seen.has(c.id)) {
        seen.add(c.id);
        if ([1, 2, 3].includes(c.status)) counts[c.status]++;
      }
    if (total !== undefined ? seen.size >= total : items.length === 0)
      return counts;
    if (seen.size === before) throw Error('渠道分页没有进展，无法确认全站数量');
  }
}
export async function overview(
  s: NewApiServerConfig,
  days: number,
  now = Date.now(),
) {
  const q = `start_timestamp=${seconds(now - days * 86400000)}&end_timestamp=${seconds(now)}`;
  const [stat, trend] = await Promise.all([
    newApiRequest<NewApiLogStat>(s, '/api/log/stat?type=2&' + q),
    newApiRequest<NewApiDataPoint[]>(s, '/api/data/?' + q),
  ]);
  const models = new Map<string, number>(),
    times = new Map<number, number>();
  for (const p of trend ?? []) {
    models.set(p.model_name, (models.get(p.model_name) ?? 0) + p.quota);
    times.set(p.created_at, (times.get(p.created_at) ?? 0) + p.quota);
  }
  return {
    stat,
    models: [...models]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([label, value]) => ({ label, value })),
    points: [...times]
      .sort((a, b) => a[0] - b[0])
      .map(([t, value]) => ({
        timestampSec: t,
        label: new Date(t * 1000).toLocaleString(),
        value,
      })),
  };
}
import { listLogs } from './log';
export function errorRoute(hours: number, endMs: number) {
  return {
    pathname: '/logs' as const,
    params: { type: '5', hours: String(hours), endMs: String(endMs) },
  };
}
export async function recentErrors(
  s: NewApiServerConfig,
  hours: number,
  endMs: number,
) {
  const { items } = await listLogs(
    s,
    {
      type: 5,
      username: '',
      model_name: '',
      channel: '',
      token_name: '',
      keyword: '',
      startMs: endMs - hours * 3600000,
      endMs,
    },
    1,
  );
  return {
    byCode: groupErrors(items, 'code'),
    byCategory: groupErrors(items, 'category'),
    channels: diagnosticChannels(items),
    sampleSize: items.length,
  };
}
export function diagnosticChannels(rows: LogViewModel[]) {
  const buckets = new Map<number, LogViewModel[]>();
  for (const row of rows) {
    if (!Number.isSafeInteger(row.channel) || row.channel < 1) continue;
    const list = buckets.get(row.channel) ?? [];
    list.push(row);
    buckets.set(row.channel, list);
  }
  return [...buckets].sort((a, b) => b[1].length - a[1].length || a[0] - b[0]);
}
export function groupSummary(rows: LogViewModel[], sampleSize: number) {
  const models = new Map<string, number>();
  for (const row of rows)
    if (row.model_name)
      models.set(row.model_name, (models.get(row.model_name) ?? 0) + 1);
  return {
    fraction: sampleSize ? rows.length / sampleSize : 0,
    channels: [
      ...new Set(
        rows.map((r) =>
          r.channel > 0
            ? `${r.channel_name || '渠道'} #${r.channel}`
            : '未分配渠道',
        ),
      ),
    ],
    models: [...models]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([name]) => name),
    summary: rows[0]?.content ?? '',
  };
}
export async function channelErrorRate(
  s: NewApiServerConfig,
  id: number,
  hours: number,
  end: number,
) {
  if (!Number.isSafeInteger(id) || id < 1 || ![1, 24, 168, 720].includes(hours))
    throw Error('无效的渠道或时间窗');
  const common = `${buildPageParams(1, 1, s.pageIndexBase)}&channel=${id}&start_timestamp=${seconds(end - hours * 3600000)}&end_timestamp=${seconds(end)}`;
  async function count(type: 2 | 5) {
    const d = await newApiRequest<{ total?: number }>(
      s,
      `/api/log/?${common}&type=${type}`,
    );
    if (
      typeof d?.total !== 'number' ||
      !Number.isSafeInteger(d.total) ||
      d.total < 0
    )
      throw Error('缺少有效的分页总数');
    return d.total;
  }
  const [success, errors] = await Promise.all([count(2), count(5)]);
  const total = success + errors;
  return {
    success,
    errors,
    total,
    rate: total ? errors / total : null,
    low: total > 0 && total < 10,
  };
}
