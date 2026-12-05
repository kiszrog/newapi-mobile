import { newApiRequest } from '../lib/newApiClient';
import { buildPageParams, normalizePagedResult } from '../lib/pagination';
import { quotaToUsd } from '../lib/quota';
import type {
  NewApiChannel,
  ChannelViewModel,
  NewApiServerConfig,
} from '../types/newapi';
export type Filters = { keyword: string; group: string; status: number };
export const channelKey = (id: string) => ['channels', id] as const;
const split = (v: string) =>
  (v || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
export function adaptChannel(
  { key: _secret, ...c }: NewApiChannel,
  unit?: number,
): ChannelViewModel {
  return {
    ...c,
    groupList: split(c.group),
    modelList: split(c.models),
    usedUsd: quotaToUsd(c.used_quota, unit),
    statusBadge:
      c.status === 1
        ? 'active'
        : c.status === 2
          ? 'disabled'
          : c.status === 3
            ? 'error'
            : 'unknown',
  };
}
export async function listChannels(
  s: NewApiServerConfig,
  f: Filters,
  page: number,
) {
  const params = new URLSearchParams(
    buildPageParams(page, 50, s.pageIndexBase),
  );
  if (f.keyword) params.set('keyword', f.keyword);
  if (f.group) params.set('group', f.group);
  if (f.status) params.set('status', String(f.status));
  const path = f.keyword || f.group ? 'search' : '';
  const raw = await newApiRequest<unknown>(s, `/api/channel/${path}?${params}`);
  const { items, total } = normalizePagedResult<NewApiChannel>(raw);
  return { items: items.map((x) => adaptChannel(x, s.quotaPerUnit)), total };
}
function numericId(id: number) {
  if (!Number.isSafeInteger(id) || id < 1) throw Error('渠道 ID 无效');
  return id;
}
export async function setChannelStatus(
  s: NewApiServerConfig,
  id: number,
  status: 1 | 2,
) {
  const detail = await newApiRequest<NewApiChannel>(
    s,
    `/api/channel/${numericId(id)}`,
  );
  if (detail?.id !== id) throw Error('渠道详情不匹配');
  const { key: _omit, ...safe } = detail;
  await newApiRequest(s, '/api/channel/', {
    method: 'PUT',
    json: { ...safe, status },
  });
}
export async function testChannel(
  s: NewApiServerConfig,
  id: number,
  model: string,
) {
  const q = model.trim() ? `?model=${encodeURIComponent(model.trim())}` : '';
  const result = await newApiRequest(
    s,
    `/api/channel/test/${numericId(id)}${q}`,
    { returnEnvelope: true },
  );
  return { message: result.message || '测活成功', seconds: result.time };
}
export const refreshBalance = (s: NewApiServerConfig, id: number) =>
  newApiRequest<number>(s, `/api/channel/update_balance/${numericId(id)}`);
export const deleteChannel = (s: NewApiServerConfig, id: number) =>
  newApiRequest(s, `/api/channel/${numericId(id)}`, { method: 'DELETE' });
