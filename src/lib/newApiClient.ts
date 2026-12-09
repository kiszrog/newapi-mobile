import type { NewApiEnvelope, NewApiServerConfig } from '../types/newapi';

export function siteOrigin(input: string) {
  const u = new URL(input.trim());
  if (
    u.protocol !== 'https:' ||
    u.username ||
    u.password ||
    u.pathname !== '/' ||
    u.search ||
    u.hash
  )
    throw Error('请输入完整的 HTTPS 站点根地址');
  return u.origin;
}
export function customHeaders(input: unknown): Record<string, string> {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw Error('自定义请求头必须是 JSON 对象');
  const result: Record<string, string> = Object.create(null);
  for (const [k, v] of Object.entries(input)) {
    if (
      !/^[a-z0-9-]+$/i.test(k) ||
      /^(authorization|new-api-user|host|cookie|origin|referer|content-length|connection|transfer-encoding|content-type|x-newapi-site|proxy-.*|sec-.*|forwarded|x-forwarded-.*)$/i.test(
        k,
      ) ||
      typeof v !== 'string' ||
      /[\r\n]/.test(v)
    )
      throw Error(`不支持的请求头：${k}`);
    result[k] = v;
  }
  return result;
}
export class ApiHttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  json?: Record<string, unknown>;
  skipAuth?: boolean;
  timeoutMs?: number;
  returnEnvelope?: boolean;
};
export function newApiRequest<T>(
  s: NewApiServerConfig,
  path: string,
  options: RequestOptions & { returnEnvelope: true },
): Promise<NewApiEnvelope<T>>;
export function newApiRequest<T>(
  s: NewApiServerConfig,
  path: string,
  options?: RequestOptions & { returnEnvelope?: false },
): Promise<T>;
export async function newApiRequest<T>(
  s: NewApiServerConfig,
  path: string,
  options: RequestOptions = {},
): Promise<T | NewApiEnvelope<T>> {
  const origin = siteOrigin(s.baseUrl);
  if (
    !path.startsWith('/api/') ||
    new URL(path, origin).pathname !== path.split('?')[0]
  )
    throw Error('无效 API 路径');
  const headers = new Headers(customHeaders(s.customHeaders ?? {}));
  if (options.json) headers.set('Content-Type', 'application/json');
  if (!options.skipAuth) {
    headers.set('Authorization', `Bearer ${s.accessToken}`);
    headers.set('New-Api-User', String(s.userId));
  }
  const proxy =
    typeof document !== 'undefined' && process.env.EXPO_PUBLIC_NEWAPI_PROXY_URL;
  if (proxy) headers.set('X-NewApi-Site', origin);
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), options.timeoutMs ?? 15000);
  try {
    const res = await fetch((proxy || origin).replace(/\/$/, '') + path, {
      headers,
      method: options.method ?? 'GET',
      body: options.json ? JSON.stringify(options.json) : undefined,
      signal: abort.signal,
      redirect: 'error',
      credentials: 'omit',
      cache: 'no-store',
    });
    const text = await res.text();
    let body: NewApiEnvelope<T>;
    try {
      body = JSON.parse(text);
    } catch {
      throw new ApiHttpError(
        res.status,
        `站点返回非 JSON（HTTP ${res.status}），请检查地址与 WAF 放行头`,
      );
    }
    if (!res.ok || body?.success !== true)
      throw new ApiHttpError(
        res.status,
        `请求失败（HTTP ${res.status}）：${body?.message || '响应格式或权限异常'}`,
      );
    return options.returnEnvelope ? body : body.data;
  } catch (e) {
    if (abort.signal.aborted) throw Error('请求超时');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
