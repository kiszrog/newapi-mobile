/**
 * 1. 多服务器配置模型
 */
export type CurrencySymbol = '$' | '¥';
export interface NewApiServerConfig {
  currencySymbol?: CurrencySymbol;
  preferredCurrencySymbol?: CurrencySymbol;
  id: string;
  name: string; // 站点名称，如 "主站"
  baseUrl: string; // 站点根地址（去除末尾 /），如 "https://api.example.com"
  accessToken: string; // 系统访问令牌（New API 后台 个人设置 -> 安全设置）
  userId: number; // 管理员 User ID（Root 默认为 1）
  customHeaders?: Record<string, string>; // 可选：用于穿透 CF / 雷池 / 宝塔 WAF 的自定义请求头
  pageIndexBase?: 0 | 1; // 分页页码基准，默认 1（兼容旧版可切为 0）
  // 运行时从 /api/status 同步的元信息
  quotaPerUnit?: number; // 默认 500000（代表 $1）
  displayInCurrency?: boolean; // 默认 true
  serverVersion?: string; // 服务端版本号
}

/**
 * 2. 统一响应信封
 */
export interface NewApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
  time?: number; // 部分接口（如 /api/channel/test/:id）会在顶层返回耗时（秒）
}

/**
 * 3. 归一化分页结构
 */
export interface PagedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

/**
 * 4. 站点状态 (/api/status)
 */
export interface NewApiStatus {
  currency_symbol?: string;
  custom_currency_symbol?: string;
  version: string;
  start_time: number;
  system_name: string;
  quota_per_unit: number;
  display_in_currency: boolean;
  server_address?: string;
  footer_html?: string;
}

/**
 * 5. 渠道管理 (/api/channel/)
 */
export enum ChannelStatus {
  Unknown = 0,
  Enabled = 1, // 启用
  ManuallyDisabled = 2, // 手动禁用
  AutoDisabled = 3, // 自动禁用（熔断）
}

export interface NewApiChannel {
  id: number;
  type: number;
  key?: string; // 列表可能为空或脱敏，更新时留空代表不修改原 Key
  status: ChannelStatus;
  name: string;
  weight?: number;
  created_time: number;
  test_time: number;
  response_time: number; // 毫秒
  base_url?: string;
  models: string; // 逗号分隔字符串
  group: string; // 逗号分隔字符串，如 "default,vip"
  used_quota: number;
  model_mapping?: string;
  priority?: number;
  auto_ban?: number;
  balance: number; // 上游余额（通常已是美元或上游货币单位）
  balance_detail?: {
    unit?: string;
    currency?: string;
    balance_result?: { unit?: string; currency?: string };
  } | null;
  balance_updated_time: number;
  tag?: string;
  remark?: string;
}

/** UI 消费的渠道归一化视图模型 */
export interface ChannelViewModel extends NewApiChannel {
  statusBadge: 'active' | 'disabled' | 'error' | 'unknown';
  groupList: string[];
  modelList: string[];
  usedUsd: number;
}

/**
 * 6. 全站日志 (/api/log/)
 */
export enum LogType {
  All = 0,
  Topup = 1, // 充值
  Consume = 2, // 消费
  Manage = 3, // 管理
  System = 4, // 系统
  Error = 5, // 错误
}

export interface NewApiLog {
  id: number;
  user_id: number;
  created_at: number; // Unix 秒级时间戳
  type: LogType;
  content: string;
  username: string;
  token_name: string;
  model_name: string;
  quota: number;
  prompt_tokens: number;
  completion_tokens: number;
  use_time: number; // 耗时（秒或毫秒，视版本而定，UI 需兼容格式化）
  is_stream: boolean;
  channel: number;
  channel_name?: string;
  token_id?: number;
  ip?: string;
  other?: string; // JSON 字符串，可能包含首字延迟 frt、缓存命中等信息
}

export interface LogViewModel extends NewApiLog {
  topup?: { credit: number | null; paid: number | null; description: string };
  typeLabel: string;
  displayTime: string;
  amountUsd: number;
  metadata: Record<string, unknown> | null;
}

export interface NewApiLogStat {
  quota: number;
  rpm?: number;
  tpm?: number;
}

/**
 * 7. 趋势统计 (/api/data/)
 */
export interface NewApiDataPoint {
  id?: number;
  user_id?: number;
  username?: string;
  model_name: string;
  created_at: number; // Unix 秒级时间戳
  token_used: number;
  count: number;
  quota: number;
}

/**
 * 8. 用户管理 (/api/user/)
 */
export interface NewApiUser {
  id: number;
  username: string;
  display_name: string;
  role: number; // 1=普通用户, 10=管理员, 100=Root
  status: number; // 1=启用, 2=封禁
  email?: string;
  quota: number; // 剩余额度
  used_quota: number; // 已用额度
  request_count: number;
  group: string;
  aff_code?: string;
  inviter_id?: number;
}

/**
 * 9. 兑换码 (/api/redemption/)
 */
export interface NewApiRedemption {
  id: number;
  user_id: number;
  key: string;
  status: number; // 1=未使用, 2=已禁用, 3=已使用
  name: string;
  quota: number;
  created_time: number;
  redeemed_time: number;
  used_user_id?: number;
}
