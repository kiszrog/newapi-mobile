import { quotaToUsd } from '../lib/quota';
import type { NewApiLog, LogViewModel } from '../types/newapi';
function obj(v: unknown): Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
}
function amount(v: unknown, raw: boolean, unit?: number) {
  if (typeof v !== 'number' && typeof v !== 'string') return null;
  const m = String(v)
    .trim()
    .match(/^([¥￥$]?)\s*(-?\d+(?:\.\d+)?)\s*(元|美元|USD|CNY|quota)?$/i);
  if (!m) return null;
  const n = Number(m[2]);
  return Number.isFinite(n)
    ? raw && !m[1] && !/^(元|美元|USD|CNY)$/i.test(m[3] ?? '')
      ? quotaToUsd(n, unit)
      : n
    : null;
}
export function topupInfo(
  row: NewApiLog,
  meta: Record<string, unknown> | null,
  unit?: number,
) {
  const text = row.content ?? '',
    m = meta ?? {},
    params = obj(obj(m.op).params);
  const parts = Array.isArray(m.content_parts) ? m.content_parts : [];
  const entries = parts.map((p) => obj(obj(p).params));
  const part = Object.assign({}, ...entries);
  const subscription = /subscription purchased|订阅/i.test(
    [text, ...parts.map((p) => obj(p).key)].join(' '),
  );
  let credit = row.quota > 0 ? quotaToUsd(row.quota, unit) : null;
  const at = (re: RegExp) => text.match(re)?.[1];
  if (!subscription) credit ??= amount(part.quota ?? m.quota, true, unit);
  if (
    credit === null &&
    typeof params.to === 'number' &&
    typeof params.from === 'number'
  )
    credit = quotaToUsd(params.to - params.from, unit);

  credit ??= amount(
    at(
      /(?:amount added\s*[:：]|topped up|充值到账[:：]?|到账金额[:：]?|充值金额[:：]?|充值额度[:：]?)\s*([¥￥$]?\s*\d+(?:\.\d+)?\s*(?:元|美元|quota)?)/i,
    ),
    true,
    unit,
  );
  if (credit === null) {
    const raw = text.match(
      /(increased|decreased) user quota by\s+(\d+(?:\.\d+)?)/i,
    );
    if (raw)
      credit = quotaToUsd(
        Number(raw[2]) * (raw[1].toLowerCase() === 'decreased' ? -1 : 1),
        unit,
      );
  }
  const paid = amount(
    part.amount ??
      m.payment_amount ??
      at(
        /(?:payment amount|支付金额|实付金额)\s*[:：]?\s*([¥￥$]?\s*\d+(?:\.\d+)?)/i,
      ),
    false,
  );
  return {
    credit: subscription && row.quota === 0 ? null : credit,
    paid,
    description: /redemption code|兑换码/i.test(text)
      ? '兑换码到账'
      : m.op
        ? '管理员额度调整'
        : subscription
          ? '订阅记录'
          : '充值记录',
  };
}
export function errorDimensions(i: Pick<LogViewModel, 'content' | 'metadata'>) {
  const m = i.metadata ?? {},
    e = obj(m.error);
  const text = [m.error_type, m.error_code, e.type, e.code, i.content]
    .filter(Boolean)
    .join(' ');
  const code =
    String(m.status_code ?? '').match(/^[45]\d\d$/)?.[0] ??
    i.content?.match(
      /(?:\bHTTP(?:\/\d(?:\.\d)?)?|\bstatus(?:[_ -]?code)?|状态码)\s*[=:：]?\s*([45]\d\d)\b/i,
    )?.[1] ??
    '无状态码';
  const category =
    /no available (?:accounts?|channels?|credentials?)|无可用(?:账号|账户|渠道)/i.test(
      text,
    )
      ? '无可用账号/渠道'
      : /insufficient.quota|余额不足|额度不足|insufficient.balance|billing_hard_limit/i.test(
            text,
          ) || code === '402'
        ? '额度不足'
        : code === '429' || /rate.limit|限流|频率限制/i.test(text)
          ? '限流'
          : ['408', '504'].includes(code) ||
              /time.?out|timed out|超时/i.test(text)
            ? '超时'
            : ['401', '403'].includes(code) ||
                /unauthorized|forbidden|鉴权/i.test(text)
              ? '访问受限/鉴权'
              : code.startsWith('5')
                ? '上游 5xx'
                : code.startsWith('4') ||
                    /model|invalid.request|模型/i.test(text)
                  ? '请求/模型错误'
                  : '其他失败';
  return { category, code };
}
export function groupErrors(
  items: LogViewModel[],
  dimension: 'category' | 'code',
) {
  const groups = new Map<string, LogViewModel[]>();
  for (const i of items) {
    const k = errorDimensions(i)[dimension];
    groups.set(k, [...(groups.get(k) ?? []), i]);
  }
  return [...groups].sort((a, b) => b[1].length - a[1].length);
}
