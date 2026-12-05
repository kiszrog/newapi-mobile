import type { CurrencySymbol, NewApiStatus } from '../types/newapi';
export function resolveCurrency(
  status?: Pick<NewApiStatus, 'currency_symbol' | 'custom_currency_symbol'>,
  manual: CurrencySymbol = '$',
): CurrencySymbol {
  for (const v of [status?.currency_symbol, status?.custom_currency_symbol]) {
    if (v === '¥' || v === '￥') return '¥';
    if (v === '$') return '$';
  }
  return manual;
}
export function formatAmount(
  amount: number,
  symbol: CurrencySymbol = '$',
  digits = 2,
) {
  return `${symbol}${amount.toFixed(digits)}`;
}
export const DEFAULT_QUOTA_PER_UNIT = 500000;
export function quotaToUsd(quota: number, unit = DEFAULT_QUOTA_PER_UNIT) {
  return quota / (unit > 0 ? unit : DEFAULT_QUOTA_PER_UNIT);
}
export function usdToQuota(usd: number, unit = DEFAULT_QUOTA_PER_UNIT) {
  return Math.round(usd * (unit > 0 ? unit : DEFAULT_QUOTA_PER_UNIT));
}
export function formatQuota(
  quota: number,
  unit?: number,
  symbol?: CurrencySymbol,
) {
  return formatAmount(quotaToUsd(quota, unit), symbol);
}
