# 自有 EAS 项目发布流程

仓库不绑定上游 Expo 账号、项目 ID 或更新地址。`com.newapi.adminmobile` 是双端占位标识，不代表已取得商店使用权。

1. 确认自有 Expo 组织、Android 包名、iOS bundle ID、签名凭证和图标使用权。按实际发行身份调整 `app.json`。
2. 使用 EAS CLI 登录后运行 `eas whoami` 核对账号，再在仓库根运行 `eas init` 创建或关联**自有**项目。用 `eas project:info` 核对组织和 project ID，审查生成的配置差异。
3. `npm ci`、`npm run typecheck`、`npm test` 后，先用 `eas build --profile preview --platform android` 或 iOS 等效命令生成内部测试包；在测试站点做真机验收和截图。
4. 需要 OTA 时单独执行 `eas update:configure`，只接受自有项目的地址；先在 preview channel 验证。不要在项目归属未经核实前执行更新命令。
5. 手动触发 CI 前，为私有仓库配置自有 `EXPO_TOKEN`；核对签名、商店条款、隐私披露、版本和回退方案后再启动 production 构建。

本次迁移未运行云构建、签名、OTA 或商店发布。截图待真机补充。
