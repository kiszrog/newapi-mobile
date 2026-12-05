import { newApiRequest } from '../lib/newApiClient';
import { buildPageParams, normalizePagedResult } from '../lib/pagination';
import type { NewApiServerConfig } from '../types/newapi';
export function positiveId(id: number) {
  if (!Number.isSafeInteger(id) || id < 1) throw Error('无效 ID');
  return id;
}
export async function assetPage<T>(
  s: NewApiServerConfig,
  resource: 'user' | 'redemption',
  keyword: string,
  page: number,
) {
  const p = new URLSearchParams(
    buildPageParams(positiveId(page), 50, s.pageIndexBase),
  );
  const k = keyword.trim();
  if (k) p.set('keyword', k);
  return normalizePagedResult<T>(
    await newApiRequest(s, `/api/${resource}/${k ? 'search' : ''}?${p}`),
  );
}
export const writePolicy = { retry: false } as const;
