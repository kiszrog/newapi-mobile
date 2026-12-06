# 白羊API · 阶段 B 验收报告

基线 `bcadff8`；目标分支 `feat/ui-refresh-v2`。只读核对部署源码，无生产 API 或数据库写入，未合并 main，未触发云构建或 OTA。

## 源站契约

核对 `router/api-router.go`、`router/channel-router.go`、`controller/channel.go`、`model/channel.go`、`constant/channel.go`、`model/option.go`、`controller/misc.go`、控制台配置和网页公告表单。渠道类型列表取自部署源码枚举。新增渠道以 `mode: single` 携带 `channel`；编辑为平铺对象，密钥留空省略 key，不能携带 status。源站启停走专用 POST `/api/channel/:id/status`。模型获取使用 GET `/api/channel/fetch_models/:id`。

分组选项分别为 GroupRatio、UserUsableGroups、AutoGroups、TopupGroupRatio；未编辑 GroupGroupRatio 等高级选项。选项 GET/PUT 均需 Root；每次保存前重读身份与全量选项，按分组字段合并，仅发送变化的选项键，禁止删除 default。多键 PUT 并非原子事务，异常后应刷新核对再操作。

结构化公告键为 console_setting.announcements 与 console_setting.announcements_enabled。字段 id/content/publishDate/type/extra，类型值小写。系统公告公开读 `/api/notice`，写 Notice 选项。非 Root 通过公开状态接口读取已发布列表。编辑后显式保存；系统公告可清空；内置安全文本 Markdown 预览支持标题、粗体、列表和行内代码，不执行 HTML。

## 本期界面

- 概览支持 1H、24H、7D、30D；错误卡对当前时间窗最近一页聚合，展示最近五条。详情抽屉与日志跳转保留错误筛选和同一时间窗结束时间，不将一页统计冒充全站总数。
- 渠道本地分类、指派以及设置页导入导出按站点隔离。删除渠道成功后清理本地指派。模型抽屉先展示已配置列表，按需拉取上游、筛选、复制与勾选保存；新增与编辑共用表单。特殊渠道类型可能需要源站专用参数，应在测试站点验收。
- 分组页可搜索、增删改，非 Root 只读。只显示分组计数，不显示平均倍率。公告中心分别有概览与设置入口。
- 代理保持方法和路径白名单；选项 PUT 仅转发本阶段所需七个键。

## 验收

`npm run typecheck` 通过；`npm run lint` 零错误零警告；`npm test` 全部 33 组通过（含新增的 7 组）；Expo Web 导出通过并清理临时目录。测试使用模拟上游覆盖写入顺序、权限降级、公告冲突、空密钥、分页时间窗和本地存储。未在生产验证写入，未做 iOS/Android 真机验收。建议在隔离测试站用普通管理员和 Root 两组身份验收，再决定是否合并。
