# 白羊API 发布前体检

迁移分支：`migration/newapi-mobile`。未操作 main、未执行云构建、OTA 或真实站点写入。

应用名白羊API；npm 名、slug 和 scheme 均为 baiyangapi；双端标识 com.baiyangapi.admin。无 owner、projectId 或更新地址。锁文件除两处根项目名外与上一提交相同。

## 本地验收

- `./node_modules/.bin/tsc --noEmit`：退出 0。
- `npm run lint`：Oxlint 1.36.0，React 插件，48 个文件、106 条规则，0 错误、0 警告。修复两个测试告警。首次使用通过 npm 缓存安装工具，不修改应用锁文件。
- `node --test tests/phase1.cjs tests/phase2.cjs tests/phase3.cjs tests/phase4.cjs`：24/24 通过，未跳过。
- `npx expo install --check`：退出 1，下列为已安装版本 → 建议范围。仅检查，未升级。

| 包 | 当前 | 建议 |
|---|---|---|
| expo | 54.0.33 | ~54.0.37 |
| expo-constants | 18.0.13 | ~18.0.14 |
| expo-dev-client | 6.0.20 | ~6.0.21 |
| expo-font | 14.0.11 | ~14.0.12 |
| expo-linking | 8.0.11 | ~8.0.12 |
| expo-router | 6.0.23 | ~6.0.24 |
| expo-updates | 29.0.16 | ~29.0.20 |

## 残留与工作流

应用配置、EAS 配置、工作流、app/src/server 无旧业务路由及旧代理环境变量。存储层有 4 个上游旧 Web 键名，仅用于 removeItem 清理，不读取或复用凭证，刻意保留；不把清理代码误报为零字符串命中。历史文档与 MIT 声明不改写。

工作流默认为 android / preview，只接受手动触发；现直接使用 Expo action 安装的 eas。当前默认分支 main 没有这份工作流；仅绑定 EXPO_TOKEN 和 eas init 不足以使 GitHub 出现手动触发入口。日后经授权让默认分支包含工作流，配置自有项目和 Android 签名凭证后再使用。未改变默认分支，未验证云端执行。

## 只读冒烟（约 5 分钟，依赖已安装、服务已启动）

在仓库根目录分别运行，先用实际授权域名替换 api.example.com。不要在公共 Expo 环境变量或源码中放凭证。

```sh
NEWAPI_ALLOWED_UPSTREAMS=api.example.com ALLOW_ORIGIN=http://localhost:8081 NEWAPI_CUSTOM_HEADERS=CF-Access-Client-Id,CF-Access-Client-Secret PORT=8787 npm run proxy
```

```sh
EXPO_PUBLIC_NEWAPI_PROXY_URL=http://127.0.0.1:8787 npm run web -- --localhost --port 8081
```

打开 http://localhost:8081。0–1 分钟检查代理 /healthz、测试连接后登录；1–2 分钟核对概览与站点；2–3 分钟只读筛选渠道和日志；3–4 分钟搜索用户、查看额度预览但不提交，切到兑换码列表；4–5 分钟打开分组页并刷新浏览器，确认需要重新登录。此为待执行步骤，不是已通过的线上测试。
