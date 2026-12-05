import { assetPage, positiveId } from './asset-page';
import { rawAmount } from './user';
import { newApiRequest } from '../lib/newApiClient';
import type { NewApiServerConfig, NewApiRedemption } from '../types/newapi';
export const redemptionKey = (s: string) => ['redemptions', s] as const;
export const listCodes = (s: NewApiServerConfig, k: string, p: number) =>
  assetPage<NewApiRedemption>(s, 'redemption', k, p);
export const statusName = (v: number) =>
  ['未知', '未使用', '已禁用', '已使用'][v] ?? '未知';
export function parseKeys(data: unknown, count: number) {
  if (
    !Array.isArray(data) ||
    data.length !== count ||
    !data.every((x) => typeof x === 'string' && x.trim()) ||
    new Set(data).size !== count
  )
    throw Error('服务端已响应，但明文列表不完整；请核对记录，不要重复创建');
  return data as string[];
}
export const copyText = (codes: string[]) => codes.join('\n');
export async function createCodes(
  s: NewApiServerConfig,
  name: string,
  usd: string,
  count: number,
) {
  const quota = rawAmount(usd, s.quotaPerUnit);
  if (
    !name.trim() ||
    !quota ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > 100
  )
    throw Error('请填写名称、正金额及 1–100 的整数数量');
  const raw = await newApiRequest(s, '/api/redemption/', {
    method: 'POST',
    json: { name: name.trim(), quota, count },
  });
  return parseKeys(raw, count);
}
export async function toggleCode(
  s: NewApiServerConfig,
  id: number,
  status: number,
) {
  if (status !== 1 && status !== 2)
    throw Error('不能更改已使用或未知状态的兑换码');
  return newApiRequest(s, '/api/redemption/?status_only=true', {
    method: 'PUT',
    json: { id: positiveId(id), status: status === 1 ? 2 : 1 },
  });
}
export const deleteCode = (s: NewApiServerConfig, id: number) =>
  newApiRequest(s, `/api/redemption/${positiveId(id)}`, { method: 'DELETE' });
