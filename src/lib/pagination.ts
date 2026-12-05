export function buildPageParams(page: number, size: number, base: 0 | 1 = 1) {
  return `p=${page - 1 + base}&page_size=${size}`;
}
export function normalizePagedResult<T>(raw: unknown) {
  const obj = raw as { items?: T[]; data?: T[]; total?: number };
  const items = Array.isArray(raw) ? (raw as T[]) : (obj?.items ?? obj?.data);
  if (!Array.isArray(items)) throw Error('分页响应缺少列表');
  const total = obj.total;
  if (total !== undefined && (!Number.isSafeInteger(total) || total < 0))
    throw Error('分页总数无效');
  return { items, total };
}
export function seconds(ms: number) {
  const n = Math.floor(ms / 1000);
  if (!/^\d{10}$/.test(String(n))) throw Error('无效的秒级时间戳');
  return n;
}
