import { ApiHttpError, newApiRequest } from '../lib/newApiClient';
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
type Detail = {
  unit?: string;
  currency?: string;
  balance_result?: { unit?: string; currency?: string };
};
export function balanceText(c: {
  balance: number;
  balance_updated_time: number;
  balance_detail?: Detail | null;
}) {
  if (c.balance === 0 && c.balance_updated_time === 0) return '未查询';
  if (!Number.isFinite(c.balance)) return '未记录';
  return valueText(c.balance, c.balance_detail);
}
function valueText(n: number, d?: Detail | null) {
  const u =
    d?.unit ??
    d?.currency ??
    d?.balance_result?.unit ??
    d?.balance_result?.currency;
  return String(n) + (typeof u === 'string' && u.trim() ? ' ' + u.trim() : '');
}
export function unpackBalance(e: {
  balance?: unknown;
  balance_detail?: Detail | null;
  data?: unknown;
  raw_response?: unknown;
}) {
  if (typeof e.raw_response === 'string' && e.raw_response.trim())
    return { kind: 'raw' as const, text: e.raw_response };
  const legacy = e.data as {
    balance?: unknown;
    balance_detail?: Detail;
  } | null;
  const v = e.balance ?? legacy?.balance ?? e.data;
  if (typeof v !== 'number' || !Number.isFinite(v))
    throw Error('响应缺少有效余额');
  return {
    kind: 'balance' as const,
    value: v,
    text: valueText(v, e.balance_detail ?? legacy?.balance_detail),
  };
}
export async function builtinBalance(s: NewApiServerConfig, id: number) {
  try {
    return unpackBalance(
      await newApiRequest(s, `/api/channel/update_balance/${numericId(id)}`, {
        returnEnvelope: true,
      }),
    );
  } catch (e) {
    const msg = (e as Error).message;
    if (/multi-key channels do not support/i.test(msg))
      throw Error('多密钥渠道不支持余额查询');
    if (/status code:\s*404|HTTP 404/i.test(msg))
      throw Error('上游未提供兼容的余额接口（404），这不表示余额为零');
    if (/not implemented yet|does not report|未实现/i.test(msg))
      throw Error('该渠道类型尚不支持查询余额');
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
export type WalletPreference = 'auto' | 'sub2api' | 'newapi';
type WalletEnvelope = {
  kind: string;
  status: string;
  provider: string;
  display_text: string;
  updated_at: number;
  note?: string;
  raw_balance?: number;
};
export async function refreshBalance(
  s: NewApiServerConfig,
  id: number,
  preference: WalletPreference = 'auto',
) {
  let d: WalletEnvelope | undefined;
  try {
    d = await newApiRequest<WalletEnvelope>(
      s,
      `/api/channel/wallet_balance/${numericId(id)}?provider=${preference}`,
      { timeoutMs: 65000 },
    );
    if (!d || typeof d !== 'object') throw Error('钱包响应无效');
  } catch (e) {
    if (!(e instanceof ApiHttpError && e.status === 404)) throw e;
  }
  if (d?.kind === 'unavailable') throw Error(d.note || '上游钱包余额不可用');
  if (d && d.kind !== 'unsupported' && d.status !== 'unsupported') {
    if (
      d.kind !== 'wallet' ||
      d.status !== 'ok' ||
      !Number.isFinite(d.raw_balance) ||
      typeof d.display_text !== 'string' ||
      !d.display_text.trim() ||
      !['sub2api', 'newapi'].includes(d.provider)
    )
      throw Error('钱包响应无效');
    return {
      kind: 'wallet' as const,
      provider: d.provider,
      text: d.display_text,
      updatedAt: d.updated_at,
      note: d.note ?? '',
    };
  }
  return builtinBalance(s, id);
}
