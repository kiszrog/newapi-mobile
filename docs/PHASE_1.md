# Phase 1：基线、接口与验收

迁移分支 `migration/newapi-mobile`。上游 KCne-hub/sub2api-mobile `a5ebb1d`，原样导入提交 `0e69148`。Node 22.16.0、npm 10.9.2；`npm ci` 后基线 `./node_modules/.bin/tsc --noEmit` 退出 0。未修改上游锁文件、Expo 标识或 EAS 配置，不向上游 EAS 发布。

## 复验命令

```sh
npm ci
./node_modules/.bin/tsc --noEmit
node --test tests/phase1.cjs
```

## Web 本地代理

```sh
NEWAPI_ALLOWED_UPSTREAMS=admin-a.example.com,admin-b.example.com \
NEWAPI_CUSTOM_HEADERS=CF-Access-Client-Id,CF-Access-Client-Secret \
ALLOW_ORIGIN=http://localhost:8081 npm run proxy
EXPO_PUBLIC_NEWAPI_PROXY_URL=http://127.0.0.1:8787 npm run web
```

变量填写自有 HTTPS 站点和允许的头名称，不在 Expo 公共变量中存令牌或头值。代理只监听回环地址，仅转发 Phase 1 的五个 GET 路径，不跟随重定向。头值在登录或编辑站点时输入。原生端直接连接站点；Web 不配置代理时需要站点自行允许 CORS。不要公开部署这个本地调试代理。旧版代理文档适用于上游基线而非此分支。

## 接口自测清单

| 接口 | 本地模拟验收 | 真实环境复验 |
|---|---|---|
| GET /api/status | 携带自定义头，不发送双鉴权头 | 填入站点放行头，确认版本、quota_per_unit |
| GET /api/user/self | 检查双头、匹配 userId；role 10、100 通过，普通用户拒绝 | 分别测试失效 token、错误 userId、非管理员，以及两个管理员角色 |
| GET /api/log/stat | 三个区间均发 10 位秒级起止，消费 type=2 | 与同区间控制台的 quota、RPM、TPM 比对 |
| GET /api/data/ | 使用同一区间，聚合模型额度 | 核对趋势与模型排行，包含空数据站点 |
| GET /api/channel/ | 请求 page_size=100；模拟服务端限 10，total=23；零基及一基分页；无进展时报错 | 在多页站点核对启用、手动禁用、自动禁用数量 |
| 本地代理 | 两个允许上游、CORS 预检、转发头过滤、拒绝非白名单上游与来源 | 浏览器登录两个自有站点后切换，核对额度单位；刷新后令牌消失 |

另在 iOS/Android 真机验证 SecureStore 重启恢复、编辑和删除站点，Web 检查 localStorage/sessionStorage 不含新令牌或敏感头。未接入真实服务器或运行真机测试。旧页面保留待迁移，新凭证不填入旧客户端。

## 后续已确认，未提前实施

Phase 3：`proxies.tsx` 改名 `logs.tsx`，同步更新路由注册。Phase 4：以 GET `/api/user/:id` → 计算 quota → PUT `/api/user/` 完整对象为主；支持时可选 POST `/api/topup`，不在结果不明时重试或二次入账。
