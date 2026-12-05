import { newApiRequest } from '../lib/newApiClient';
import type { NewApiServerConfig } from '../types/newapi';
export const groupKey = (serverId: string) => ['groups', serverId] as const;
export async function listGroups(s: NewApiServerConfig) {
  const raw = await newApiRequest<unknown>(s, '/api/group/');
  if (!Array.isArray(raw) || raw.some((x) => typeof x !== 'string'))
    throw Error('分组响应格式异常');
  return [...new Set<string>(raw)];
}
