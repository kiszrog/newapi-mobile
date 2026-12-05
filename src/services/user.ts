import { assetPage, positiveId } from './asset-page';
import { newApiRequest } from '../lib/newApiClient';
import { usdToQuota } from '../lib/quota';
import type { NewApiServerConfig, NewApiUser } from '../types/newapi';
export const userKey = (s: string) => ['users', s] as const;
export const listUsers = (s: NewApiServerConfig, k: string, p: number) =>
  assetPage<NewApiUser>(s, 'user', k, p);
export async function getUser(s: NewApiServerConfig, id: number) {
  const u = await newApiRequest<NewApiUser & { password?: string }>(
    s,
    `/api/user/${positiveId(id)}`,
  );
  if (
    u?.id !== id ||
    !Number.isSafeInteger(u.quota) ||
    typeof u.username !== 'string' ||
    typeof u.group !== 'string'
  )
    throw Error('用户详情不完整或 ID 不符');
  const { password: _discard, ...safe } = u;
  return safe;
}
export type Mode = 'add' | 'subtract' | 'set';
export function rawAmount(input: string, unit?: number) {
  if (!/^\d+(?:\.\d+)?$/.test(input.trim())) throw Error('请输入非负美元金额');
  const n = usdToQuota(Number(input), unit);
  if (!Number.isSafeInteger(n) || (n === 0 && Number(input) > 0))
    throw Error('超出可表示的额度范围');
  return n;
}
export function preview(
  current: number,
  mode: Mode,
  usd: string,
  unit?: number,
) {
  const raw = rawAmount(usd, unit);
  if (mode !== 'set' && raw === 0) throw Error('调整额必须大于零');
  const next = mode === 'set' ? raw : current + (mode === 'add' ? raw : -raw);
  if (!Number.isSafeInteger(next) || next < 0)
    throw Error('调整后额度不能为负数或溢出');
  return { raw, next };
}
export async function adjustQuota(
  s: NewApiServerConfig,
  id: number,
  mode: Mode,
  usd: string,
) {
  const u = await getUser(s, id);
  const { next } = preview(u.quota, mode, usd, s.quotaPerUnit);
  await newApiRequest(s, '/api/user/', {
    method: 'PUT',
    json: { ...u, quota: next },
  });
  return next;
}
export async function manageUser(
  s: NewApiServerConfig,
  id: number,
  action: 'enable' | 'disable',
) {
  positiveId(id);
  if (action === 'disable' && id === s.userId)
    throw Error('不能禁用当前管理员');
  await newApiRequest(s, '/api/user/manage', {
    method: 'POST',
    json: { id, action },
  });
}
