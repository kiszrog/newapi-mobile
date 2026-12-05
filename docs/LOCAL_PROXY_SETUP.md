# Web 本地调试代理

原生 App 不需要代理。Web 可直连已正确配置 CORS 的 HTTPS 站点，也可在同一台开发机分两个终端运行：

```sh
NEWAPI_ALLOWED_UPSTREAMS=a.example.org,b.example.org \
ALLOW_ORIGIN=http://localhost:8081 \
NEWAPI_CUSTOM_HEADERS=CF-Access-Client-Id,CF-Access-Client-Secret \
npm run proxy
```

```sh
EXPO_PUBLIC_NEWAPI_PROXY_URL=http://127.0.0.1:8787 npm run web
```

替换示例域名；`ALLOW_ORIGIN` 须精确匹配开发页面来源，`PORT` 默认 8787。`NEWAPI_CUSTOM_HEADERS` 仅填可转发的头名称，值通过登录表单输入。禁止把令牌、Cookie 或放行头值放进公开 Expo 变量。检查 `GET /healthz` 确认代理启动。

代理仅监听回环，校验上游、来源、路径与方法，不跟随重定向。登录后转发双鉴权头。日志只读，禁止删用户及直接充值。具体规则见 `server/channel-routes.js`，不要放宽成通用转发器或将本代理开放到公网。
