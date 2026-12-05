export const DEFAULT_QUOTA_PER_UNIT = 500000;
export function quotaToUsd(quota: number, unit = DEFAULT_QUOTA_PER_UNIT) {
  return quota / (unit > 0 ? unit : DEFAULT_QUOTA_PER_UNIT);
}
export function usdToQuota(usd: number, unit = DEFAULT_QUOTA_PER_UNIT) {
  return Math.round(usd * (unit > 0 ? unit : DEFAULT_QUOTA_PER_UNIT));
}
export function formatQuota(quota: number, unit?: number) {
  return `$${quotaToUsd(quota, unit).toFixed(2)}`;
}
