import { newApiRequest } from '../lib/newApiClient';
import {
  buildPageParams,
  normalizePagedResult,
  seconds,
} from '../lib/pagination';
import type {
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
  const counts = new Map<string, number>();
  for (const i of items) {
    const m = i.metadata ?? {};
    const tag = String(
      m.status_code ??
        m.error_type ??
        i.content?.match(/\b[45]\d{2}\b/)?.[0] ??
        '其他错误',
    );
    counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return { items, counts: [...counts], recent: items.slice(0, 5) };
}
