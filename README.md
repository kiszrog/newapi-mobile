# newapi-mobile

面向 New API 管理员的 移动控制台。五个 Tab 覆盖概览、渠道、日志、用户与资产、站点设置。分组入口位于用户页页头，不占用 Tab。

## 本地运行

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm start
```

原生端直接连接 HTTPS 站点根地址。填写系统访问令牌和数字用户 ID；先读取 `/api/status`，再用 `Authorization: Bearer …` 和 `New-Api-User` 请求 `/api/user/self`。身份必须匹配且 `role >= 10`。原生端凭证使用 SecureStore，Web 仅保留内存态。

Web 调试参见 [本地代理](docs/LOCAL_PROXY_SETUP.md)。发布准备见 [自有 EAS 项目](docs/EXPO_RELEASE.md)。测试使用模拟上游，无需真实管理员令牌。

## 管理操作

用户额度以本站 `quota_per_unit` 换算，提交前重新读取用户；不调用充值接口。超时后先核对余额，不要立即重试。兑换码属于可用资产，生成后仅向预期接收者交付。

截图待真机验收后补充，不使用旧项目截图。上游 MIT 声明与历史记录保留于 `LICENSE`、`CHANGELOG.md` 及 Git 历史。
