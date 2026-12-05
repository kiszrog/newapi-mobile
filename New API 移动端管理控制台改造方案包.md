# New API 移动端管理控制台改造方案包（6.2astra 精准执行规范）

> **文档定位**：本规范为面向 AI 编程代理（`6.2astra`）的**精准改造执行手册**。目标是基于本地克隆的 `sub2api-mobile`（`ckken/sub2api-mobile` 或 `KCne-hub/sub2api-mobile`）仓库，采用**“保 UI 骨架、换协议底座”**策略，将其无损改造为面向 New API 站长的原生移动端管理控制台（暂命名 `NewAPI Admin Mobile`）。

---

## 0. 执行铁律与改造边界（Guardrails）

在动手修改任何代码前，必须严格遵守以下边界，避免过度重构或破坏现有工程能力：

### ✅ 必须保留（DO NOT BREAK）
1. **技术栈与工程骨架**：保留 Expo SDK、React Native、Expo Router 文件路由、TanStack Query 缓存体系、Valtio 状态管理及现有深浅色主题/样式系统。
2. **UI 组件复用**：最大程度复用 `src/components/` 下的卡片、徽章、筛选芯片、弹窗、下拉刷新列表与图表组件，仅替换文案与绑定的数据字段。
3. **安全存储边界**：
   * 原生端（iOS / Android）继续使用安全存储（如 `expo-secure-store`）持久化敏感凭证（`accessToken`）。
   * Web 调试端**严禁**将 `accessToken` 持久化写入 `localStorage` 或 `sessionStorage`，仅保留内存态。
4. **云构建流水线**：保留 `.github/workflows/` 下的 EAS 构建配置，仅在 Phase 4 统一替换应用标识符。

### 🔄 必须替换（MUST REPLACE）
1. **鉴权体系**：由 Sub2API 的单头 `x-api-key` 替换为 New API 的双头 `Authorization: Bearer <token>` + `New-Api-User: <userId>`。
2. **响应解包**：由标准 HTTP 状态码判断，替换为**拦截 HTTP 200 但 `success === false`** 的 New API 业务信封解包器。
3. **业务域映射**：
   * `Accounts（账号池）` $\rightarrow$ **`Channels（渠道管理与一键测活）`**
   * `Proxies（代理池）` $\rightarrow$ **`Logs（全站请求与错误日志）`**
   * `Users / Groups` $\rightarrow$ **`Users（用户与额度）/ Redemptions（兑换码）/ Groups（分组）`**

### 🚫 严禁行为（FORBIDDEN）
1. **禁止盲改文件路径**：必须先执行 Phase 0 扫描真实目录结构，再修改代码。
2. **禁止在页面组件里写裸 `fetch` 或硬编码 `500000`**：所有请求必须走 `src/lib/newApiClient.ts`，所有金额换算必须走 `src/lib/quota.ts`。
3. **禁止一次性跨越多个 Phase 修改**：每完成一个 Phase 必须通过 `tsc --noEmit`（或项目自带的 `typecheck`）后再进入下一阶段。

---

## 1. Phase 0：仓库盘点与文件映射（强制前置步骤）

**执行指令**：在修改任何业务代码前，先读取 `package.json`、`app.json`、`server/`、`app/` 及 `src/` 目录，输出下表并向用户确认：

| 原仓库路径 | 现有职责 | 改造动作（保留 / 重构 / 替换 / 删除） | 对应目标模块 |
| :--- | :--- | :--- | :--- |
| `src/store/...` | 服务器配置与全局状态 | 重构 | 新增 `userId`、`customHeaders`、`quotaPerUnit` |
| `src/lib/...` | HTTP 请求器 | 重构 / 新增 | `newApiClient.ts`、`quota.ts`、`pagination.ts` |
| `src/services/...` | Sub2API 接口封装 | 替换 | 拆分为 `status`、`channel`、`log`、`user`、`redemption` |
| `app/(tabs)/...` | 底部导航与主页面 | 重构 | 概览、渠道、日志、用户/资产、设置 |
| `server/...` | 本地 Web CORS 代理（如有） | 重构 | 放行 `Authorization` 与 `New-Api-User` 请求头 |

---

## 2. 完整 TypeScript 类型契约（`src/types/newapi.ts`）

直接创建 `src/types/newapi.ts` 作为全项目唯一类型事实源（Single Source of Truth）：

```ts
/**
 * 1. 多服务器配置模型
 */
export interface NewApiServerConfig {
  id: string;
  name: string;                          // 站点名称，如 "主站"
  baseUrl: string;                       // 站点根地址（去除末尾 /），如 "https://api.example.com"
  accessToken: string;                   // 系统访问令牌（New API 后台 个人设置 -> 安全设置）
  userId: number;                        // 管理员 User ID（Root 默认为 1）
  customHeaders?: Record<string, string>;// 可选：用于穿透 CF / 雷池 / 宝塔 WAF 的自定义请求头
  pageIndexBase?: 0 | 1;                 // 分页页码基准，默认 1（兼容旧版可切为 0）
  // 运行时从 /api/status 同步的元信息
  quotaPerUnit?: number;                 // 默认 500000（代表 $1）
  displayInCurrency?: boolean;           // 默认 true
  serverVersion?: string;                // 服务端版本号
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
  Enabled = 1,          // 启用
  ManuallyDisabled = 2, // 手动禁用
  AutoDisabled = 3,     // 自动禁用（熔断）
}

export interface NewApiChannel {
  id: number;
  type: number;
  key?: string;         // 列表可能为空或脱敏，更新时留空代表不修改原 Key
  status: ChannelStatus;
  name: string;
  weight?: number;
  created_time: number;
  test_time: number;
  response_time: number; // 毫秒
  base_url?: string;
  models: string;        // 逗号分隔字符串
  group: string;         // 逗号分隔字符串，如 "default,vip"
  used_quota: number;
  model_mapping?: string;
  priority?: number;
  auto_ban?: number;
  balance: number;       // 上游余额（通常已是美元或上游货币单位）
  balance_updated_time: number;
  tag?: string;
  remark?: string;
}

/** UI 消费的渠道归一化视图模型 */
export interface ChannelViewModel extends NewApiChannel {
  statusBadge: 'active' | 'disabled' | 'error';
  groupList: string[];
  modelList: string[];
  usedUsd: number;
}

/**
 * 6. 全站日志 (/api/log/)
 */
export enum LogType {
  All = 0,
  Topup = 1,     // 充值
  Consume = 2,   // 消费
  Manage = 3,    // 管理
  System = 4,    // 系统
  Error = 5,     // 错误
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
  use_time: number;      // 耗时（秒或毫秒，视版本而定，UI 需兼容格式化）
  is_stream: boolean;
  channel: number;
  channel_name?: string;
  token_id?: number;
  ip?: string;
  other?: string;        // JSON 字符串，可能包含首字延迟 frt、缓存命中等信息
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
  role: number;       // 1=普通用户, 10=管理员, 100=Root
  status: number;     // 1=启用, 2=封禁
  email?: string;
  quota: number;      // 剩余额度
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
```

---

## 3. 底层网络、额度与分页工具（`src/lib/`）

### 3.1 统一请求封装（`src/lib/newApiClient.ts`）
必须处理 **双请求头注入、超时控制、非 JSON（WAF/CF 拦截页）识别、HTTP 200 但 `success: false` 拦截**：

```ts
import { NewApiEnvelope, NewApiServerConfig } from '../types/newapi';

export class NewApiError extends Error {
  status?: number;
  isWafBlocked?: boolean;
  constructor(message: string, status?: number, isWafBlocked = false) {
    super(message);
    this.name = 'NewApiError';
    this.status = status;
    this.isWafBlocked = isWafBlocked;
  }
}

export interface RequestOptions extends RequestInit {
  timeoutMs?: number;
  /** 为 true 时返回完整信封（用于读取顶层 time 字段，如渠道测活） */
  returnEnvelope?: boolean;
  /** 跳过鉴权头（如 /api/status） */
  skipAuth?: boolean;
}

export async function newApiRequest<T>(
  server: NewApiServerConfig,
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { timeoutMs = 15000, returnEnvelope = false, skipAuth = false, ...fetchOpts } = options;
  const baseUrl = server.baseUrl.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${baseUrl}${normalizedPath}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(server.customHeaders ?? {}),
    ...(fetchOpts.headers as Record<string, string> | undefined),
  };

  if (!skipAuth) {
    headers['Authorization'] = `Bearer ${server.accessToken}`;
    headers['New-Api-User'] = String(server.userId);
  }

  try {
    const res = await fetch(url, {
      ...fetchOpts,
      headers,
      signal: controller.signal,
    });

    const rawText = await res.text();
    let json: NewApiEnvelope<T>;
    try {
      json = JSON.parse(rawText);
    } catch {
      const looksLikeHtml = /<html|<!doctype|<title|cloudflare/i.test(rawText);
      throw new NewApiError(
        looksLikeHtml
          ? `请求被 WAF/CF 拦截或返回了网页 (HTTP ${res.status})，请在站点设置中配置放行头或检查地址`
          : `服务端返回非 JSON 数据 (HTTP ${res.status})`,
        res.status,
        looksLikeHtml
      );
    }

    if (!res.ok || json.success === false) {
      throw new NewApiError(json.message || `请求失败 (HTTP ${res.status})`, res.status);
    }

    return (returnEnvelope ? json : json.data) as T;
  } catch (err: unknown) {
    if (err instanceof NewApiError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new NewApiError(`请求超时 (${Math.round(timeoutMs / 1000)}s)`);
    }
    throw new NewApiError(err instanceof Error ? err.message : '网络连接失败');
  } finally {
    clearTimeout(timer);
  }
}
```

### 3.2 动态额度换算器（`src/lib/quota.ts`）

```ts
export const DEFAULT_QUOTA_PER_UNIT = 500000;

export function quotaToUsd(quota: number, quotaPerUnit = DEFAULT_QUOTA_PER_UNIT): number {
  const unit = quotaPerUnit > 0 ? quotaPerUnit : DEFAULT_QUOTA_PER_UNIT;
  return (quota || 0) / unit;
}

export function usdToQuota(usd: number, quotaPerUnit = DEFAULT_QUOTA_PER_UNIT): number {
  const unit = quotaPerUnit > 0 ? quotaPerUnit : DEFAULT_QUOTA_PER_UNIT;
  return Math.round((usd || 0) * unit);
}

export function formatQuota(
  quota: number,
  quotaPerUnit = DEFAULT_QUOTA_PER_UNIT,
  decimals = 2
): string {
  return `$${quotaToUsd(quota, quotaPerUnit).toFixed(decimals)}`;
}
```

### 3.3 分页结构归一化（`src/lib/pagination.ts`）

```ts
import { PagedResult } from '../types/newapi';

export function buildPageParams(page: number, pageSize: number, base: 0 | 1 = 1): string {
  const p = base === 0 ? Math.max(0, page - 1) : Math.max(1, page);
  return `p=${p}&page_size=${pageSize}`;
}

export function normalizePagedResult<T>(
  raw: unknown,
  page: number,
  pageSize: number
): PagedResult<T> {
  if (Array.isArray(raw)) {
    return {
      items: raw as T[],
      total: raw.length,
      page,
      pageSize,
      hasMore: raw.length >= pageSize,
    };
  }
  const obj = (raw ?? {}) as Record<string, unknown>;
  const items = (Array.isArray(obj.items)
    ? obj.items
    : Array.isArray(obj.data)
      ? obj.data
      : []) as T[];
  const total = typeof obj.total === 'number' ? obj.total : items.length;
  return {
    items,
    total,
    page: typeof obj.page === 'number' ? obj.page : page,
    pageSize: typeof obj.page_size === 'number' ? obj.page_size : pageSize,
    hasMore: items.length >= pageSize && page * pageSize < total,
  };
}
```

---

## 4. 全量接口映射矩阵与缓存失效规则（`src/services/`）

### 4.1 接口契约总表

| 模块 | 方法与路径 | 参数 / Body | 返回处理 | TanStack Query Key / 失效策略 |
| :--- | :--- | :--- | :--- | :--- |
| **状态** | `GET /api/status` | 无（`skipAuth: true`） | `NewApiStatus` | `['status', serverId]`，切换站点时立即拉取并更新 `quotaPerUnit` |
| **鉴权校验** | `GET /api/user/self` | 无 | `NewApiUser` | 仅用于设置页「测试连接」，验证双请求头与管理员 `role >= 10` |
| **看板统计** | `GET /api/log/stat` | `type`, `start_timestamp`, `end_timestamp`, `username`, `model_name`, `channel` | `NewApiLogStat` | `['dashboard', 'stat', serverId, range]` |
| **看板趋势** | `GET /api/data/` | `start_timestamp`, `end_timestamp`, `username` | `NewApiDataPoint[]` | `['dashboard', 'trend', serverId, range]` |
| **渠道列表** | `GET /api/channel/` | `p`, `page_size`, `status`, `type`, `tag_mode` | `normalizePagedResult` + `toChannelViewModel` | `['channels', serverId, filters]` |
| **渠道搜索** | `GET /api/channel/search` | `keyword`, `group`, `model`, `status` | `normalizePagedResult` + `toChannelViewModel` | `['channels', 'search', serverId, filters]` |
| **渠道详情** | `GET /api/channel/:id` | 路径 `id` | `NewApiChannel` | `['channel', serverId, id]` |
| **渠道更新** | `PUT /api/channel/` | JSON Body | `NewApiChannel` | 成功后 invalidate `['channels', serverId]` |
| **渠道删除** | `DELETE /api/channel/:id` | 路径 `id` | void | 需二次确认弹窗；成功后 invalidate `['channels', serverId]` |
| **渠道测活** | `GET /api/channel/test/:id` | 可选 `?model={name}` | `returnEnvelope: true`，读取 `time` 与 `message` | 成功后 invalidate `['channels', serverId]` |
| **刷新余额** | `GET /api/channel/update_balance/:id` | 路径 `id` | `number` | 成功后 invalidate `['channels', serverId]` |
| **全站日志** | `GET /api/log/` | `p`, `page_size`, `type`, `start_timestamp`, `end_timestamp`, `username`, `token_name`, `model_name`, `channel` | `normalizePagedResult<NewApiLog>` | `['logs', serverId, filters]` |
| **日志搜索** | `GET /api/log/search` | `keyword` | `normalizePagedResult<NewApiLog>` | `['logs', 'search', serverId, keyword]` |
| **用户列表** | `GET /api/user/` | `p`, `page_size` | `normalizePagedResult<NewApiUser>` | `['users', serverId, page]` |
| **用户搜索** | `GET /api/user/search` | `keyword`, `group` | `normalizePagedResult<NewApiUser>` | `['users', 'search', serverId, keyword]` |
| **用户详情** | `GET /api/user/:id` | 路径 `id` | `NewApiUser` | 修改额度前强制现拉 |
| **用户管控** | `POST /api/user/manage` | `{ id, action }`（`enable`/`disable`/`promote`/`demote`/`delete`） | `NewApiUser` | 成功后 invalidate `['users', serverId]` |
| **用户充值** | `POST /api/topup` | `{ user_id, quota, remark }` | void | 优先调用；失败时降级为「先 `GET /api/user/:id` 再 `PUT /api/user/`」 |
| **分组列表** | `GET /api/group/` | 无 | `string[]` | `['groups', serverId]` |
| **兑换码** | `GET / POST / PUT / DELETE /api/redemption/` | 分页或创建体 `{ name, count, quota }` | `normalizePagedResult<NewApiRedemption>` | 成功后 invalidate `['redemptions', serverId]` |

### 4.2 必须遵守的 5 条业务防坑规则

1. **用户额度修改（Read-Before-Write）**：
   * 管理员给用户充值时，优先尝试 `POST /api/topup`。
   * 若需要直接调整余额（增/减额度）走 `PUT /api/user/`，**严禁**只提交 `{ id, quota }` 残缺对象。必须先调用 `GET /api/user/:id` 获取完整用户对象，仅更新 `quota` 字段后整包提交，防止清空用户的 `group`、`display_name` 等字段。
2. **渠道状态切换与编辑保护**：
   * 列表页一键开关渠道时，若走 `PUT /api/channel/`，优先先 `GET /api/channel/:id` 获取详情或确认目标版本支持局部更新；**严禁**把脱敏星号（如 `sk-***`）作为 `key` 提交回去覆盖真实密钥（未修改密钥时 `key` 传空字符串 `""` 或省略）。
3. **渠道字段归一化（`toChannelViewModel`）**：
   * `status === 1` $\rightarrow$ `'active'`；`status === 2` $\rightarrow$ `'disabled'`；`status === 3` $\rightarrow$ `'error'`（UI 用红色徽章标注「自动熔断」）。
   * `group` 与 `models` 均为逗号分隔字符串，统一用 `.split(',').map(s => s.trim()).filter(Boolean)` 转为数组。
4. **`/api/token/` 权限边界**：
   * New API 的 `/api/token/` 仅返回**当前认证管理员自己的令牌**，不是全站用户令牌。不要将“全站用户令牌管理”接到该接口；查用户令牌消耗请走 `/api/log/` 按 `token_name` 筛选。
5. **时间戳单位统一**：
   * New API 的 `start_timestamp`、`end_timestamp`、`created_at`、`test_time` 均为 **Unix 秒级时间戳**（10 位整数），构造查询参数时务必 `Math.floor(Date.now() / 1000)`，严禁传毫秒级 13 位时间戳。

---

## 5. 页面路由与交互改造清单（`app/`）

| 底部 Tab | 页面定位 | 核心展示与交互要求 |
| :--- | :--- | :--- |
| **Tab 1: 概览** | `Dashboard` | 顶部多站切换器；`24H / 7D / 30D` 时间范围切换；4 张核心指标卡（区间总消耗 USD、RPM/TPM、活跃渠道数、自动熔断渠道数）；热点模型消耗排行列表。 |
| **Tab 2: 渠道** | `Channels` | 顶部状态筛选芯片（全部 / 启用 / 手动禁用 / 自动熔断）+ 分组筛选 + 关键词搜索；卡片展示渠道名、状态徽章、分组 Tags、优先级/权重、`response_time` 延迟、已用额度与上游余额；快捷按钮：**一键开关、测活（弹窗可选模型并展示耗时/报错）、刷新余额**。 |
| **Tab 3: 日志** | `Logs` | 替换原“代理池”Tab；顶部类型芯片（全部 / 消费 / 错误 / 充值）+ 搜索栏（支持用户名、模型名、渠道 ID）；列表项展示时间、模型名、用户名、渠道、消耗金额、Token 数与耗时；点击展开完整日志详情（含 `content` 报错堆栈与 `other` JSON）。 |
| **Tab 4: 用户** | `Users & Assets` | 顶部 Segmented 切换「用户管理 / 兑换码」；用户列表支持搜索、封禁/解封、弹窗充值/调整额度；兑换码支持列表查看、一键复制、新建生成。 |
| **Tab 5: 设置** | `Settings` | 多服务器增删改；表单包含 `name`、`baseUrl`、`userId`、`accessToken`、`pageIndexBase`、可选 `customHeaders`；提供**「测试连接」**按钮（依次调 `/api/status` 与 `/api/user/self`，明确反馈版本号、管理员角色与 `quota_per_unit`）。 |

---

## 6. 分阶段实施与验收标准（Phase 1 $\rightarrow$ Phase 4）

### Phase 1：底座、鉴权与概览页
* **任务**：创建 `src/types/newapi.ts`、`src/lib/newApiClient.ts`、`src/lib/quota.ts`、`src/lib/pagination.ts`；改造 `src/store/` 多站配置与 `server/` 本地代理；对接设置页「测试连接」与 Tab 1 概览页。
* **验收**：`tsc --noEmit` 零报错；输入错误 `userId` 或错误 Token 时弹出明确中文错误提示；切换站点后 `quota_per_unit` 自动刷新。

### Phase 2：渠道管理与一键测活
* **任务**：实现 `src/services/channel.ts`；将原 Accounts 页面完整改造为 Channels 页面，接入状态筛选、搜索、一键开关、选模型测活与余额刷新。
* **验收**：`tsc --noEmit` 零报错；能正确区分「手动禁用」与「自动熔断」；测活成功显示耗时（秒），失败显示上游原始 `message`。

### Phase 3：全站日志替换代理池
* **任务**：移除原 Proxies 相关 service 与页面代码；实现 `src/services/log.ts` 与 Tab 3 日志页（分页加载、错误日志快捷筛选、详情抽屉）。
* **验收**：`tsc --noEmit` 零报错；时间戳参数为 10 位秒级整数；长错误日志可完整展开阅读不截断。

### Phase 4：用户、兑换码与工程收尾
* **任务**：实现 `src/services/user.ts` 与 `src/services/redemption.ts`；落地 Tab 4 用户管理（含安全额度调整）与兑换码；更新 `app.json` 中的 `name`、`slug`、Android `package` 与 iOS `bundleIdentifier`，避免与原 `sub2api-mobile` 冲突。
* **验收**：`tsc --noEmit` 与 lint 零报错；全量代码搜索无残留 `x-api-key` 或 Sub2API 死链。

---

## 7. 给 6.2astra 的首轮启动指令

将本文件保存至仓库根目录的 `NEWAPI_MOBILE_MIGRATION_PLAN.md`，然后向 `6.2astra` 发送以下指令：

```text
请先完整阅读仓库根目录的 `NEWAPI_MOBILE_MIGRATION_PLAN.md`。
严格按照其中的「0. 执行铁律」与「1. Phase 0」要求开始工作：
1. 扫描当前仓库的 `package.json`、`app.json`、`server/`、`app/` 和 `src/` 目录。
2. 输出完整的《原仓库文件与改造映射表》，列出哪些文件保留、重构、替换或删除。
3. 在我确认你的 Phase 0 映射表之前，不要修改任何代码文件。
```