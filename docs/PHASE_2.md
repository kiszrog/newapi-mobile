# Phase 2 验收报告：渠道管理、分组查询与单渠道测活

分支：`migration/newapi-mobile`。实现提交：`1daefe4`，前序 Phase 1 提交：`4f64324`。未合并到 `main`。

**结论：** 类型检查通过，Phase 1 回归与 Phase 2 接口测试共 12 组全部通过。测试使用模拟上游，未对真实渠道执行测活、余额刷新、启停或删除；移动端交互仍需验收。

## 本期改动

| 模块 | 行为与边界 |
|---|---|
| 渠道列表 | 支持关键词、状态、分组筛选和分页；查询键含站点 ID。复用 Phase 1 的分页解析，按站点配置兼容 0/1 基页码。 |
| 渠道适配 | `src/services/channel.ts` 将 `group`、`models` 拆为去空白的数组，按站点额度单位换算已用金额。状态 1 为启用、2 为手动禁用、3 为自动禁用（熔断）；其余显示未知。列表数据不保留渠道密钥。 |
| 分组 | `src/services/group.ts` 请求 `GET /api/group/`，为渠道筛选和分组页提供去重名称；缓存按站点隔离。 |
| 单渠道测活 | `GET /api/channel/test/:id` 可带编码后的 `model`。从响应顶层读取 `time`（秒）与 `message`，保留零秒结果；业务失败显示上游消息。 |
| 状态、余额、删除 | 启停前读取渠道详情并校验 ID，再 `PUT /api/channel/`；请求体省略 `key`，不回传脱敏值。支持单渠道刷新余额；删除前显示含名称和 ID 的二次确认。成功后刷新本站渠道列表及概览健康计数。 |
| 路由 | 沿用可见的渠道 Tab，移除旧 Accounts 列表、创建入口及对应路由注册；未改动 Phase 3 的代理池路由。 |

## Web 本地代理放行矩阵

| 方法 | 路径 |
|---|---|
| GET、PUT、DELETE | `/api/channel/`、`/api/channel/:id` |
| GET | `/api/channel/search`、`/api/channel/models`、`/api/models`、`/api/group/` |
| GET | `/api/channel/test`、`/api/channel/test/:id`、`/api/channel/update_balance`、`/api/channel/update_balance/:id` |
| DELETE | `/api/channel/disabled` |

`:id` 只接受正整数。保留 Phase 1 路径、HTTPS 上游白名单、回环监听和禁止跟随重定向。CORS 预检声明 `GET, POST, PUT, DELETE, OPTIONS`，但不会给未列入矩阵的 POST 放行。批量操作仅开放代理转发，不提供批量操作按钮。

## 自动验证

在仓库根目录复验：

```sh
./node_modules/.bin/tsc --noEmit
node --test tests/phase1.cjs tests/phase2.cjs
```

| 验证项 | 已记录结果 |
|---|---|
| TypeScript | 零报错 |
| Phase 1 回归 | 6/6 通过 |
| Phase 2 新增 | 6/6 通过：字段与状态适配；筛选、页码及缓存隔离；状态更新不回传密钥；测活耗时与错误消息；分组、余额及单条删除；代理路径、方法与 PUT 请求体转发。 |

## 测试站点人工验收清单（待执行）

- [ ] 选择两个站点分别筛选分组并翻页；切站后不显示上一站的渠道或分组。
- [ ] 对测试渠道分别使用默认模型、指定模型测活；成功时核对耗时，失败时核对上游消息。
- [ ] 启停测试渠道，核对列表与概览计数；恢复原状态后再次测活，确认原密钥仍可用。
- [ ] 刷新单渠道余额，并与同一站点后台核对。
- [ ] 对一次性测试渠道先取消删除，确认仍存在；仅在确认可销毁时验证删除及列表刷新。
