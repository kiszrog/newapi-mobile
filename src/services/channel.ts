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
  await newApiRequest(s, `/api/channel/${id}/status`, {
    method: 'POST',
    json: { status },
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
export function unpackBalance(e: {
  balance?: unknown;
  data?: unknown;
  raw_response?: unknown;
}) {
  const v =
    e.balance ??
    (typeof e.data === 'object' && e.data !== null && 'balance' in e.data
      ? e.data.balance
      : e.data);
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  throw Error(
    e.raw_response
      ? '上游返回了自定义原文，没有标准数值余额'
      : '响应缺少有效余额',
  );
}
export async function refreshBalance(s: NewApiServerConfig, id: number) {
  try {
    return unpackBalance(
      await newApiRequest(s, `/api/channel/update_balance/${numericId(id)}`, {
        returnEnvelope: true,
      }),
    );
  } catch (e) {
    const msg = (e as Error).message;
    if (
      /404|not implemented|not support|不支持|未实现|does not report/i.test(msg)
    )
      throw Error(
        '此渠道类型或上游不提供兼容的余额接口；多密钥渠道也可能不支持查询。',
      );
    throw e;
  }
}
export const deleteChannel = (s: NewApiServerConfig, id: number) =>
  newApiRequest(s, `/api/channel/${numericId(id)}`, { method: 'DELETE' });
import { channelTypes } from './channel-types';
export type ChannelFields = {
  name: string;
  type: number;
  key: string;
  base_url: string;
  group: string;
  models: string;
  priority: number;
  weight: number;
  model_mapping: string;
};
export async function fetchChannelModels(s: NewApiServerConfig, id: number) {
  const v = await newApiRequest<unknown>(
    s,
    `/api/channel/fetch_models/${numericId(id)}`,
  );
  if (!Array.isArray(v) || v.some((x) => typeof x !== 'string'))
    throw Error('模型响应异常');
  return [...new Set<string>(v)];
}
export async function saveChannel(
  s: NewApiServerConfig,
  form: ChannelFields,
  id?: number,
) {
  const { key, ...data } = form;
  if (
    !data.name.trim() ||
    !channelTypes[data.type] ||
    !data.group.trim() ||
    !data.models.trim() ||
    (!id && !key.trim()) ||
    !Number.isSafeInteger(data.priority) ||
    !Number.isSafeInteger(data.weight) ||
    data.weight < 0
  )
    throw Error('请核对名称、类型、模型、分组、权重与密钥');
  if (data.model_mapping.trim()) {
    const m = JSON.parse(data.model_mapping);
    if (
      !m ||
      typeof m !== 'object' ||
      Array.isArray(m) ||
      Object.values(m).some((v) => typeof v !== 'string')
    )
      throw Error('模型重定向需为字符串映射');
  }
  const channel = { ...data, ...(key.trim() ? { key: key.trim() } : {}) };
  return id
    ? newApiRequest(s, '/api/channel/', {
        method: 'PUT',
        json: { id: numericId(id), ...channel },
      })
    : newApiRequest(s, '/api/channel/', {
        method: 'POST',
        json: { mode: 'single', channel },
      });
}
export async function updateModels(
  s: NewApiServerConfig,
  id: number,
  models: string[],
) {
  if (!models.length) throw Error('至少保留一个模型');
  const d = await newApiRequest<NewApiChannel>(
    s,
    `/api/channel/${numericId(id)}`,
  );
  if (d.id !== id) throw Error('渠道不匹配');
  return newApiRequest(s, '/api/channel/', {
    method: 'PUT',
    json: { id, type: d.type, name: d.name, models: models.join(',') },
  });
}
