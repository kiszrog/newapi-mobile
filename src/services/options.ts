import { newApiRequest } from '../lib/newApiClient';
import type { NewApiServerConfig as Site, NewApiUser } from '../types/newapi';
export const keys = [
  'GroupRatio',
  'UserUsableGroups',
  'AutoGroups',
  'TopupGroupRatio',
  'Notice',
  'console_setting.announcements',
  'console_setting.announcements_enabled',
] as const;
export type Key = (typeof keys)[number];
export async function rootAccess(s: Site) {
  const u = await newApiRequest<NewApiUser>(s, '/api/user/self');
  return u.id === s.userId && u.role >= 100;
}
export async function options(s: Site) {
  if (!(await rootAccess(s))) throw Error('仅 Root 可以读取系统选项');
  const rows = await newApiRequest<{ key: string; value: string }[]>(
    s,
    '/api/option/',
  );
  return new Map(
    rows
      .filter((r) => keys.includes(r.key as Key))
      .map((r) => [r.key, r.value]),
  );
}
export async function putOption(s: Site, key: Key, value: string) {
  await newApiRequest(s, '/api/option/', {
    method: 'PUT',
    json: { key, value },
  });
}
