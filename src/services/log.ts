import { newApiRequest } from '../lib/newApiClient';
import {
  buildPageParams,
  normalizePagedResult,
  seconds,
} from '../lib/pagination';
import { quotaToUsd } from '../lib/quota';
import { formatUnixSeconds } from '../lib/formatters';
import type {
  NewApiServerConfig,
  NewApiLog,
  LogViewModel,
  LogType,
} from '../types/newapi';
export type LogFilters = {
  type: LogType | 'administrative';
  keyword: string;
  username: string;
  model_name: string;
  token_name: string;
  channel: string;
  startMs?: number;
  endMs?: number;
};
export const logKey = (id: string, f: LogFilters) => ['logs', id, f] as const;
export const validChannel = (v: string) =>
  v.trim() === '' ||
  (/^[1-9]\d*$/.test(v.trim()) && Number.isSafeInteger(Number(v)));
const types = ['全部', '充值', '消费', '管理', '系统', '错误'];
export function adaptLog(row: NewApiLog, unit?: number): LogViewModel {
  let metadata = null;
  try {
    const obj = JSON.parse(row.other || 'null');
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) metadata = obj;
  } catch {
    /* Malformed optional metadata must not hide the log. */
  }
  return {
    ...row,
    typeLabel: types[row.type] ?? `未知类型（${row.type}）`,
    displayTime: formatUnixSeconds(row.created_at),
    amountUsd: quotaToUsd(row.quota ?? 0, unit),
    metadata,
  };
}
export async function listLogs(
  s: NewApiServerConfig,
  f: LogFilters,
  page: number,
) {
  if (!validChannel(f.channel)) throw Error('渠道 ID 必须是正整数');
  const q = new URLSearchParams(buildPageParams(page, 50, s.pageIndexBase));
  q.set('type', String(f.type === 'administrative' ? 0 : f.type));
  for (const key of [
    'username',
    'token_name',
    'model_name',
    'channel',
    'keyword',
  ] as const) {
    const v = f[key].trim();
    if (v) q.set(key, v);
  }
  if (f.startMs !== undefined)
    q.set('start_timestamp', String(seconds(f.startMs)));
  if (f.endMs !== undefined) q.set('end_timestamp', String(seconds(f.endMs)));
  if (f.startMs !== undefined && f.endMs !== undefined && f.endMs < f.startMs)
    throw Error('时间范围无效');
  const raw = await newApiRequest<unknown>(
    s,
    `/api/log/${q.has('keyword') ? 'search' : ''}?${q}`,
  );
  const { items, total } = normalizePagedResult<NewApiLog>(raw);
  return {
    ids: items.map((r) => r.id),
    total,
    items: items
      .filter(
        (r) => f.type !== 'administrative' || r.type === 3 || r.type === 4,
      )
      .map((r) => adaptLog(r, s.quotaPerUnit)),
  };
}
export function nextLogPage(
  last: { ids: number[]; total?: number },
  pages: { ids: number[] }[],
) {
  const before = new Set(pages.slice(0, -1).flatMap((p) => p.ids));
  const after = new Set([...before, ...last.ids]);
  return after.size === before.size ||
    (last.total !== undefined && after.size >= last.total)
    ? undefined
    : pages.length + 1;
}
