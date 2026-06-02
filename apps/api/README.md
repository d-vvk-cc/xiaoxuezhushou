# apps/api · 核心业务 API（NestJS）

> Sprint 1 Day 1 交付。启动只要两步：起数据库 → `pnpm dev`。

## 前置条件

- Node 20（`.nvmrc` 已锁）
- pnpm 9（`npm i -g pnpm`）
- 根目录 `infra/docker-compose.yml` 已 `up -d`，schema 已 init（见 开工包/README.md）

## 本地启动（5 步）

```bash
# 1. 放到 monorepo 里
#    最终路径应为 xxkc/apps/api/
#    monorepo 根 pnpm-workspace.yaml 要包含 apps/*

# 2. 安装依赖（在 monorepo 根执行也可）
cd apps/api
pnpm install

# 3. 准备 .env
cp .env.example .env
# 编辑 JWT_SECRET（随便 32 字节 base64），MOCK_WX 先留 true

# 4. 反向生成 Prisma model（依赖数据库已经 init 过）
pnpm prisma:pull
pnpm prisma:generate

# 5. 起服务
pnpm dev
```

看到：

```
🚀  xxkc-api listening on :3000  prefix=/api/v1
```

## 健康检查

```bash
curl -s http://localhost:3000/health | jq
# {
#   "ok": true,
#   "service": "xxkc-api",
#   "version": "0.0.1",
#   "uptimeSec": 3,
#   "checks": { "db": "ok", "redis": "ok" }
# }
```

注意 `/health` 和 `/healthz` **不走** `/api/v1/` 前缀，给 k8s liveness probe 用。业务接口都走 `/api/v1/...`。

## 测试

```bash
pnpm test              # 跑单元测试
pnpm test:cov          # 带覆盖率（Sprint 1 出口要 ≥ 70%）
```

## 目录结构

```
apps/api/
├── src/
│   ├── main.ts                         # 启动入口：全局前缀 / 管道 / 过滤器 / 拦截器
│   ├── app.module.ts                   # 根模块：ConfigModule + LoggerModule + Prisma + Health
│   ├── config/
│   │   ├── configuration.ts            # env → 类型化配置
│   │   └── validation.schema.ts        # Joi 校验，缺 env 直接挂
│   ├── common/
│   │   ├── errors/
│   │   │   ├── error-codes.ts          # 1xxx~9xxx 错误码表（对齐 Phase5）
│   │   │   └── business.exception.ts   # 业务异常基类
│   │   ├── filters/
│   │   │   └── all-exceptions.filter.ts # 统一 { ok:false, code, ... } 响应
│   │   └── interceptors/
│   │       └── response.interceptor.ts  # 成功响应统一 { ok:true, data }
│   ├── prisma/
│   │   ├── prisma.module.ts            # @Global 导出
│   │   └── prisma.service.ts           # extends PrismaClient + ping()
│   └── health/
│       ├── health.module.ts
│       ├── health.controller.ts        # /health /healthz
│       └── redis.client.ts             # ioredis 包装 + ping()
├── test/
│   └── health.controller.spec.ts
├── prisma/
│   └── schema.prisma                   # 占位，pnpm prisma:pull 后覆盖
├── .env.example
├── nest-cli.json
├── package.json
└── tsconfig.json
```

## 约定

**响应体格式**（全局）：

```jsonc
// 成功
{ "ok": true, "data": { ... } }
// 失败
{ "ok": false, "code": 1004, "errorKey": "PHONE_ALREADY_BOUND", "message": "...", "requestId": "..." }
```

**抛业务异常**：

```ts
import { BusinessException } from '@/common/errors/business.exception';

if (count >= 5) {
  throw new BusinessException('CHILD_LIMIT_REACHED', { parentId });
}
```

新增错误码：改 `error-codes.ts` 一个地方，同步更新 Phase5 文档。

**日志**：用 `nestjs-pino` 的 `Logger`，请求级别自动注入 `req.id`（后续接 OpenTelemetry 可平滑切换）。

## Day 2 · A1 微信登录（已交付）

### 验收脚本

```bash
# 1) 确保 .env 里 MOCK_WX=true（默认就是）
pnpm dev

# 2) 另开终端：沙箱走登录
curl -s -X POST http://localhost:3000/api/v1/auth/wx-login \
  -H 'Content-Type: application/json' \
  -d '{"code":"abc123","nickname":"Joker","avatarUrl":"http://x/a.png"}' | jq

# 期待：
# {
#   "ok": true,
#   "data": {
#     "token": "eyJ...",
#     "tokenTtlSeconds": 2592000,
#     "isNew": true,
#     "parentUser": { "id": "...", "unionId": "mock_unionid_...", ... }
#   }
# }

# 3) 再来一次，isNew 应为 false（upsert 生效）
curl -s -X POST http://localhost:3000/api/v1/auth/wx-login \
  -H 'Content-Type: application/json' \
  -d '{"code":"abc123"}' | jq '.data.isNew'
# → false

# 4) 拿 token 访问 /auth/me（走全局 JwtAuthGuard）
TOKEN='<上面返回的 token>'
curl -s http://localhost:3000/api/v1/auth/me -H "Authorization: Bearer $TOKEN" | jq
# → { "ok": true, "data": { "parentId": "...", "unionId": "...", "phone": null } }

# 5) 负路径：沙箱 code 以 fail- 开头
curl -s -X POST http://localhost:3000/api/v1/auth/wx-login \
  -H 'Content-Type: application/json' \
  -d '{"code":"fail-xxx"}' | jq
# → { "ok": false, "code": 1001, "errorKey": "WX_CODE_INVALID", "message": "微信 code 无效或已过期" }

# 6) 跑单测
pnpm test -- auth
# AuthService · wxLogin 4 ✓   WxMockClient 4 ✓
```

### 切到真实微信（Day 2 后期）

拿到 AppID 后，把 `.env` 改为：
```
MOCK_WX=false
WX_APPID=wx1234567890abcdef
WX_APPSECRET=<商户后台复制>
```

重启 `pnpm dev`，同一 controller 这时会调用 `https://api.weixin.qq.com/sns/jscode2session`，其余逻辑无变化。

### 已加的东西

- **src/auth/**
  - `auth.module.ts` — 按 `MOCK_WX` 切 WxClient 实现；JWT 配置注入 TTL
  - `auth.controller.ts` — `POST /auth/wx-login`（@Public）、`GET /auth/me`（需 token）
  - `auth.service.ts` — code2session → upsert parent_user → 签 JWT
  - `wx/wx.client.ts` — `IWxClient` + `WxMockClient` + `WxRealClient`（undici 调 weixin api）
  - `strategies/jwt.strategy.ts` — 校验 token → 注入 req.user
  - `guards/jwt-auth.guard.ts` — 全局生效；`@Public()` 和 `/health*` 豁免
  - `decorators/public.decorator.ts` + `current-user.decorator.ts`
  - `dto/wx-login.dto.ts` — `code` 必填，`nickname`/`avatarUrl` 可选
- **app.module.ts** — 全局注册 `JwtAuthGuard`

## Day 3 · A2 手机号绑定（已交付）

### 验收脚本

```bash
# 前提：pnpm dev 已启动，MOCK_WX=true，MOCK_SMS=true

# 1) 先用 wx-login 拿一个登录态的 token
TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/wx-login \
  -H 'Content-Type: application/json' \
  -d '{"code":"abc123"}' | jq -r '.data.token')

# 2) 发送手机验证码（Mock 模式下真实 code 在 server 日志里）
curl -s -X POST http://localhost:3000/api/v1/auth/send-sms-code \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13800138000"}' | jq
# 期待：{ "ok": true, "data": { "ttlSeconds": 300 } }
# 同时 server 终端看到：[MOCK-SMS] → 13800138000  code=123456

# 3) 看日志里的 code，带 token 绑定手机号
CODE='<server 日志里的 6 位数字>'
curl -s -X POST http://localhost:3000/api/v1/auth/bind-phone \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"phone\":\"13800138000\",\"code\":\"$CODE\"}" | jq
# 期待：新 token + parentUser.phone="13800138000"

# 4) 负路径 ① 错误验证码
curl -s -X POST http://localhost:3000/api/v1/auth/bind-phone \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13800138000","code":"999999"}' | jq
# → { "ok":false, "code":1002, "errorKey":"PHONE_CODE_WRONG" }

# 5) 负路径 ② 限频（连发 6 次）
for i in 1 2 3 4 5 6; do
  curl -s -X POST http://localhost:3000/api/v1/auth/send-sms-code \
    -H 'Content-Type: application/json' \
    -d '{"phone":"13800138001"}' | jq -c '.ok, .errorKey'
done
# 前 5 条 ok=true，第 6 条 → SMS_RATE_LIMITED

# 6) 负路径 ③ 手机号已被其他家长绑定
#    （先登录另一个 mock 账号，试图绑定同一手机号）
TOKEN2=$(curl -s -X POST http://localhost:3000/api/v1/auth/wx-login \
  -H 'Content-Type: application/json' -d '{"code":"other-user"}' | jq -r '.data.token')
# 发码 → 绑定 → 报 PHONE_ALREADY_BOUND

# 7) 跑单测
pnpm test
# AuthService 7 ✓    SmsCodeService 6 ✓    WxMockClient 4 ✓    HealthController 3 ✓
```

### 切到真实阿里云短信

拿到 AK + 模板后，`.env` 改：
```
MOCK_SMS=false
ALI_SMS_AK_ID=LTAI...
ALI_SMS_AK_SECRET=...
ALI_SMS_SIGN_NAME=小学课程助学
ALI_SMS_TEMPLATE_LOGIN=SMS_xxxxxxxx
```

模板建议（阿里云后台提交审核，通常 1~3 天）：
> 您正在登录【小学课程助学】，验证码 ${code}，5 分钟内有效。请勿泄露。

### 已加的东西

- **src/auth/sms/**
  - `sms.client.ts` — `ISmsClient` + `SmsMockClient`（只打日志）+ `SmsAliyunClient`（惰性加载 SDK）
  - `sms.token.ts` — DI token
  - `sms-code.service.ts` — Redis 限频（`sms:rate:<phone>` 1h 窗口 + `sms:code:<phone>` 5min TTL），generateCode/sendCode/verifyCode
- **src/auth/dto/** — `send-sms-code.dto.ts`、`bind-phone.dto.ts`（CN 手机号正则 + 6 位 code）
- **auth.controller.ts** — 新增 `POST /auth/send-sms-code`（@Public）、`POST /auth/bind-phone`（鉴权）
- **auth.service.ts** — `bindPhone()`：验码 → 唯一性检查 → 更新 phone → 重签 JWT
- **auth.module.ts** — `SmsClient` 工厂切换；依赖 `HealthModule` 暴露的 `RedisClient`
- **config / env** — 新增 `MOCK_SMS`、`SMS_CODE_TTL_SECONDS`、`SMS_RATE_PER_HOUR`、阿里云 4 项

## Day 4 · A3 孩子档案 + A4 教材绑定（已交付）

### 验收脚本

```bash
# 前提：pnpm dev 已启动，Day 3 的登录态可用
TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/wx-login \
  -H 'Content-Type: application/json' -d '{"code":"abc123"}' | jq -r '.data.token')

# 1) 新建一个孩子：小明，二年级，2017-05-20（年龄合理 → warnings=[]）
curl -s -X POST http://localhost:3000/api/v1/children \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"nickname":"小明","gender":"male","grade":2,"birthday":"2017-05-20"}' | jq
# → { "ok":true, "data": { "child": {...}, "warnings": [] } }
CHILD_ID='<上面返回的 child.id>'

# 2) 故意新建一个年级/生日不匹配的：一年级但 2013 年生
curl -s -X POST http://localhost:3000/api/v1/children \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"nickname":"大哥","gender":"male","grade":1,"birthday":"2013-01-01"}' | jq '.data.warnings'
# → [ { "code":"GRADE_AGE_MISMATCH", "message":"...", "meta":{"grade":1,"expectedAge":6,"actualAge":12} } ]
# 注意：warning 不 block，child 已创建成功

# 3) 连开到第 6 个（先开 5 个），第 6 个应 → CHILD_LIMIT_REACHED
for n in a b c d; do
  curl -s -X POST http://localhost:3000/api/v1/children \
    -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
    -d "{\"nickname\":\"$n\",\"gender\":\"other\",\"grade\":3,\"birthday\":\"2018-03-03\"}" > /dev/null
done
curl -s -X POST http://localhost:3000/api/v1/children \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"nickname":"第6个","gender":"other","grade":3,"birthday":"2018-03-03"}' | jq
# → { "ok":false, "code":2001, "errorKey":"CHILD_LIMIT_REACHED" }

# 4) 列表：按 created_at 升序，已软删的不在
curl -s http://localhost:3000/api/v1/children -H "Authorization: Bearer $TOKEN" | jq '.data | length'

# 5) 取一个 textbook_id（人教二下数学，来自 0002_seed_master_data.sql）
TB=$(psql "$DATABASE_URL" -Atc "SELECT id FROM textbook WHERE publisher='pep' AND grade=2 AND term=2 AND subject='math' LIMIT 1;")

# 6) 绑定教材（人教二下数学）
curl -s -X POST "http://localhost:3000/api/v1/children/$CHILD_ID/bindings" \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d "{\"textbookId\":\"$TB\"}" | jq
# → { "ok":true, "data": { "id":"...", "subject":"math", "textbook":{...} } }

# 7) 再次绑定同学科教材 → TEXTBOOK_BINDING_DUP
#    (DDL UNIQUE(child_id, subject) 兜底，service 层前置检测给出业务错误码)
curl -s -X POST "http://localhost:3000/api/v1/children/$CHILD_ID/bindings" \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d "{\"textbookId\":\"$TB\"}" | jq
# → { "ok":false, "code":2003, "errorKey":"TEXTBOOK_BINDING_DUP" }

# 8) 即使换成同学科的另一版（北师大），也会被 UNIQUE(child_id, subject) 拦住
#    正确流程：先解绑再绑新的（DELETE + POST）
TB2=$(psql "$DATABASE_URL" -Atc "SELECT id FROM textbook WHERE publisher='bsd' AND grade=2 AND term=2 AND subject='math' LIMIT 1;")
curl -s -X POST "http://localhost:3000/api/v1/children/$CHILD_ID/bindings" \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d "{\"textbookId\":\"$TB2\"}" | jq '.errorKey'
# → "TEXTBOOK_BINDING_DUP"
curl -s "http://localhost:3000/api/v1/children/$CHILD_ID/bindings" \
  -H "Authorization: Bearer $TOKEN" | jq '.data[] | {publisher:.textbook.publisher,subject}'
# → 只有人教版一条

# 9) 软删一个孩子 → status=deleted，list 里消失
curl -s -X DELETE "http://localhost:3000/api/v1/children/$CHILD_ID" \
  -H "Authorization: Bearer $TOKEN" | jq
# → { "ok":true, "data": { "id":"...", "status":"deleted" } }

# 10) 跑单测
pnpm test
# BindingsService 8 ✓   ChildrenService 7 ✓   checkGradeBirthday 5 ✓
# + Day 1~3 之前的 20 条，目前 40+ ✓
```

### 已加的东西

- **src/children/**
  - `children.module.ts` — 注册 ChildrenService + BindingsService 与两个 controller
  - `children.controller.ts` — `POST/GET/GET :id/PATCH :id/DELETE :id /api/v1/children`
  - `children.service.ts` — 5 个 CRUD 操作 + `findOwned` 归属保护 + 软删除 + `toView()`
  - `bindings.controller.ts` — `POST/GET/DELETE /api/v1/children/:childId/bindings`
  - `bindings.service.ts` — `$transaction` 内先 `updateMany` 降级旧 primary 再 `create`；`TEXTBOOK_BINDING_DUP` 前置检查
  - `grade-check.util.ts` — 学年分界 9/1；年龄偏差 ≥ 2 返回 `GRADE_AGE_MISMATCH`（不阻断）
  - `dto/create-child.dto.ts`、`update-child.dto.ts`（PartialType）、`create-binding.dto.ts`
- **app.module.ts** — 新增 `ChildrenModule`
- **config** — `MAX_CHILD_PROFILES=5`（Joi 校验 + biz.maxChildProfiles）
- **package.json** — `@nestjs/mapped-types`

## Sprint 2 Day 1 · 内容域只读接口（已交付）

> Sprint 2 正式启动。Day 1 切片：扩充单元/知识点种子 + 上线两个只读接口（`/units`、`/knowledge-points`）+ 小程序端单元列表页。避开 Sprint 2 大头（运营后台 / OCR / 向量化）到 Day 2~5 再做。

### 验收脚本

```bash
# 前提：pnpm dev 已启动，Day 3 的登录态可用
TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/wx-login \
  -H 'Content-Type: application/json' -d '{"code":"abc123"}' | jq -r '.data.token')

# 1) 应用种子：把二下数学 8 单元（人教+北师大）+ 知识点映射写入
psql "$DATABASE_URL" -f 开工包/db/0003_seed_units_knowledge.sql
# 期待：textbook.status = 'published'，textbook_node 新增人教 8 条 + 北师大 8 条 level=1 记录
#      node_knowledge 新增 16~24 条单元 → 知识点 的映射关系（幂等；多跑一次都 ON CONFLICT DO NOTHING）

# 2) 取一个 textbookId 试手（MVP：人教 · 二下 · 数学）
TB=$(psql "$DATABASE_URL" -Atc "SELECT id FROM textbook WHERE publisher='pep' AND grade=2 AND term=2 AND subject='math' AND status='published' LIMIT 1;")

# 3) GET /units?textbookId=… 列出该本教材的所有单元（按 idx 升序）
curl -s -H "Authorization: Bearer $TOKEN" \
  "http://localhost:3000/api/v1/units?textbookId=$TB" | jq
# 期待：{ "ok":true, "data":[
#   { "id":"...", "idx":1, "title":"数据收集整理", "kpCount":2 },
#   { "id":"...", "idx":2, "title":"表内除法（一）", "kpCount":3 },
#   ... 共 8 条
# ] }

# 4) 负路径 ①：textbookId 非数字 → VALIDATION_FAILED
curl -s -H "Authorization: Bearer $TOKEN" \
  "http://localhost:3000/api/v1/units?textbookId=not-a-number" | jq
# → { "ok":false, "code":9001, "errorKey":"VALIDATION_FAILED" }

# 5) 负路径 ②：textbookId 不存在 或 status='draft' → NOT_FOUND
curl -s -H "Authorization: Bearer $TOKEN" \
  "http://localhost:3000/api/v1/units?textbookId=999999" | jq
# → { "ok":false, "code":9404, "errorKey":"NOT_FOUND" }

# 6) GET /knowledge-points?unitId=… 看单元下的知识点清单
UNIT_ID=$(curl -s -H "Authorization: Bearer $TOKEN" \
  "http://localhost:3000/api/v1/units?textbookId=$TB" | jq -r '.data[0].id')
curl -s -H "Authorization: Bearer $TOKEN" \
  "http://localhost:3000/api/v1/knowledge-points?unitId=$UNIT_ID" | jq
# 期待：{ "ok":true, "data":[ { "id":"...", "code":"KP-M-201", "title":"…", "difficulty":1 }, ... ] }

# 7) GET /knowledge-points?subject=math&q=除法 按学科模糊搜索
curl -s -H "Authorization: Bearer $TOKEN" \
  "http://localhost:3000/api/v1/knowledge-points?subject=math&q=%E9%99%A4%E6%B3%95" | jq '.data | length'
# → N 条包含「除法」的知识点

# 8) 跑全量单测
pnpm test
# 新增 UnitsService 5 ✓ + KnowledgePointsService 5 ✓
# 累计 Day 1~5 + Sprint 2 Day 1 ≈ 50+ 条
```

### 已加的东西

- **db/0003_seed_units_knowledge.sql**
  - 扩充 `textbook_node`：人教 + 北师大 二下数学各 8 个 level=1 单元
  - `WITH unit_kp(...) AS (VALUES ...)` + LATERAL unnest → 批量写 `node_knowledge` 映射
  - 把 MVP 这 2 本 textbook + 下挂 16 个 node 的 `status` 升到 `'published'`
  - 全文幂等：`ON CONFLICT DO NOTHING` + `IF NOT EXISTS`
- **src/units/**
  - `units.module.ts` + `units.controller.ts` — `GET /api/v1/units?textbookId=`
  - `units.service.ts` — `listByTextbook()`：校验 textbook 存在且已发布 → 查 level=1 node → 合并 node_knowledge 计数 `kpCount`
  - `dto/list-units.query.dto.ts` — textbookId 必填 + 字符串数字校验
- **src/knowledge-points/**
  - `knowledge-points.module.ts` + `knowledge-points.controller.ts` — 路由分流：`?unitId=` 走 listByUnit，`?subject=` 走 search
  - `knowledge-points.service.ts` — `listByUnit()` 两步查询（先 node_knowledge，再 knowledge_point `IN`）；`search({subject, q})` 支持可选模糊
  - `dto/` — ListByUnit + Search 两个 query DTO
- **src/app.module.ts** — 注册 UnitsModule + KnowledgePointsModule
- **test/units.service.spec.ts**（5 ✓）+ **test/knowledge-points.service.spec.ts**（5 ✓）
  - 覆盖：ordered+kpCount / NOT_FOUND(missing) / NOT_FOUND(draft) / VALIDATION_FAILED(非数字) / 空 published units
  - 以及：listByUnit 两步查询、空 unit 返回 []、search(subject only)、search(subject+q)
- **apps/miniapp/src/pages/unit-list/**（3 文件） — 读 `?textbookId=&title=` → 调 `/units` → 渲染带 kpCount 的列表，点击单元目前只 toast（出题向导落在 Sprint 3）
- **apps/miniapp/src/pages/home/index.tsx** — 新增 `goUnitList()`，用 publisher label + grade + term 构造标题跳转
- **apps/miniapp/src/app.config.ts** — 注册 `pages/unit-list/index`

## Sprint 2 Day 2 · 运营后台认证（已交付）

> 目标：把「登录 → 会话 → 退出」这条最小闭环跑通。CRUD 面板留到 Day 3。

### 交付内容（两个面）

**后端 `apps/api`（+ 9 文件 / 6 修改）：**
- `db/0004_seed_admin.sql` — 新建 `admin_user` 表（幂等）+ 种子 Joker 账号
- `src/admin-auth/`：module + controller + service + DTO + strategy + guard + decorator
- `src/common/errors/error-codes.ts` — 新增 `ADMIN_LOGIN_INVALID` / `ADMIN_DISABLED` / `ADMIN_FORBIDDEN`
- `src/common/bigint-patch.ts` — **TD-03** 全局兜底：`BigInt.prototype.toJSON` → string
- `src/config/*` — 新增 `ADMIN_JWT_SECRET` + `ADMIN_JWT_TTL_SECONDS`（独立 secret、默认 8h）
- `.env.example` — 新增两个 env
- `package.json` — `bcryptjs` + `@types/bcryptjs`
- `test/admin-auth.service.spec.ts` — 6 条单测（登录成功 / 密码错 / 邮箱不存在 / 禁用 / me 正常 / me 已禁用）

**前端 `apps/admin`（全新 Next.js 14 App Router）：**
- `package.json` / `tsconfig.json` / `next.config.js` / `tailwind.config.ts` / `postcss.config.js`
- `src/app/layout.tsx` + `globals.css` + `page.tsx`（根路由重定向）
- `src/app/login/page.tsx` — 邮箱密码登录页
- `src/app/dashboard/{layout,page}.tsx` — 鉴权壳 + 侧栏 + 概览 4 个 metric card
- `src/app/dashboard/textbooks/page.tsx` — Day 3 占位
- `src/components/Sidebar.tsx` — 5 个导航项（textbooks 已开启，其余标 Sprint 3）
- `src/lib/api.ts` — fetch 封装 + cookie token + 401 自动跳 /login
- `.env.example` + `README.md`

**顺手清理的技术债：**
- **TD-02**（miniapp + README）：`'bnup'` → `'bsd'`，对齐 DDL 实际枚举
- **TD-03**（后端）：BigInt JSON 全局兜底 + 更正 Day 1 README 中错写的错误码（9001 / 9404 而非 3001 / 3002）

### 验收脚本

```bash
# 前提：apps/api 已起，DB 已跑 0001/0002/0003；.env 里 ADMIN_JWT_SECRET 至少 16 字节

# 1) 种子 Joker 管理员（幂等）
psql "$DATABASE_URL" -f 开工包/db/0004_seed_admin.sql
# → admin_user 表建好，joker@xxkc.dev 账号写入

# 2) 登录（拿 token）
ADMIN_TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/admin/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"joker@xxkc.dev","password":"Joker2026!"}' | jq -r '.data.token')
echo $ADMIN_TOKEN   # eyJ...

# 3) /admin/auth/me 校验会话
curl -s http://localhost:3000/api/v1/admin/auth/me \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq
# → { "ok":true, "data":{ "id":"1", "email":"joker@xxkc.dev", "role":"root", "nickname":"Joker" } }

# 4) 负路径 ①：密码错 → ADMIN_LOGIN_INVALID
curl -s -X POST http://localhost:3000/api/v1/admin/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"joker@xxkc.dev","password":"wrong"}' | jq
# → { "ok":false, "code":1101, "errorKey":"ADMIN_LOGIN_INVALID" }

# 5) 负路径 ②：邮箱不存在 → 同 errorKey（防嗅探）
curl -s -X POST http://localhost:3000/api/v1/admin/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"ghost@xxkc.dev","password":"anything"}' | jq
# → 同上 ADMIN_LOGIN_INVALID

# 6) 负路径 ③：家长端 token 调后台接口 → 401（audience 校验失败）
PARENT_TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/wx-login \
  -H 'Content-Type: application/json' -d '{"code":"abc123"}' | jq -r '.data.token')
curl -s -o /dev/null -w "%{http_code}\n" \
  http://localhost:3000/api/v1/admin/auth/me \
  -H "Authorization: Bearer $PARENT_TOKEN"
# → 401

# 7) 负路径 ④：后台 token 调家长端接口 → 401（两套 secret 互不相识）
curl -s -o /dev/null -w "%{http_code}\n" \
  http://localhost:3000/api/v1/auth/me \
  -H "Authorization: Bearer $ADMIN_TOKEN"
# → 401

# 8) 跑全量单测
pnpm test
# 新增 AdminAuthService 6 ✓；累计 Sprint 1~2 Day 2 ≈ 56+ 条
```

### 前端联调

```bash
cd apps/admin
pnpm install
cp .env.example .env.local
pnpm dev
# → http://localhost:3001 → 登录 joker@xxkc.dev / Joker2026! → 进入 Dashboard
```

---

## Sprint 2 Day 3 · 教材 CRUD + 角色鉴权

> 交付物：`@AdminRoles` 装饰器 + `AdminRolesGuard`、`POST/PATCH/publish/retire /admin/textbooks` 全链路 + 配套单测 + 前端表格与新建弹窗。

### 路由一览（/api/v1 前缀）

| Method | Path | 角色 | 说明 |
|---|---|---|---|
| GET  | `/admin/textbooks`              | 任一 admin | 列表（支持 subject/publisher/grade/term/status 过滤） |
| GET  | `/admin/textbooks/:id`          | 任一 admin | 详情 |
| POST | `/admin/textbooks`              | root \| ops | 新建（默认 status=draft） |
| PATCH| `/admin/textbooks/:id`          | root \| ops | 仅改 coverUrl（主键字段拒改，避免破坏 UNIQUE 与已有绑定） |
| POST | `/admin/textbooks/:id/publish`  | root \| ops | draft / retired → published |
| POST | `/admin/textbooks/:id/retire`   | root \| ops | published → retired |

### 角色体系

- `root`：最高权限（员工管理类动作留给 Sprint 3；MVP 内与 ops 等价）
- `ops`：运营日常。教材 / 单元 / 出题所有写路径
- `content`：只读 + 知识点文案维护（Sprint 3 开放写路径）

装饰器用法：

```ts
@AdminRoles('root', 'ops')
@Post()
create(@Body() dto: CreateAdminTextbookDto) { ... }
```

Guard 链顺序：`AdminJwtAuthGuard → AdminRolesGuard`。未标注 `@AdminRoles` 时默认放行（= 登录即可）。

### 状态机

```
draft ──publish──▶ published ──retire──▶ retired
                     ▲                      │
                     └─────republish────────┘
```

非法跃迁抛 `TEXTBOOK_STATUS_INVALID` (code=2005)。

### 手工冒烟（需先跑过 Day 2 拿到 `$ADMIN_TOKEN`）

```bash
# 1) 列表（全部状态）
curl -s http://localhost:3000/api/v1/admin/textbooks \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.data | length'

# 2) 新建草稿
curl -s -X POST http://localhost:3000/api/v1/admin/textbooks \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"subject":"math","publisher":"pep","grade":3,"term":1,"versionYear":2024}' | jq
# → { ok:true, data:{ id:"...", status:"draft", ... } }
ID=$(!! | jq -r '.data.id')

# 3) 再次建同版本 → TEXTBOOK_EDITION_DUP
curl -s -X POST http://localhost:3000/api/v1/admin/textbooks \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"subject":"math","publisher":"pep","grade":3,"term":1,"versionYear":2024}' | jq '.errorKey'
# → "TEXTBOOK_EDITION_DUP"

# 4) 发布 draft → published
curl -s -X POST "http://localhost:3000/api/v1/admin/textbooks/$ID/publish" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.data.status'
# → "published"

# 5) published 再发布 → TEXTBOOK_STATUS_INVALID
curl -s -X POST "http://localhost:3000/api/v1/admin/textbooks/$ID/publish" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.errorKey'
# → "TEXTBOOK_STATUS_INVALID"

# 6) 下架
curl -s -X POST "http://localhost:3000/api/v1/admin/textbooks/$ID/retire" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq '.data.status'
# → "retired"

# 7) 负路径：未登录（不带 token）→ 401
curl -s -o /dev/null -w "%{http_code}\n" \
  http://localhost:3000/api/v1/admin/textbooks
# → 401

# 8) 跑单测
pnpm test
# 新增 AdminTextbooksService 11 ✓ + AdminRolesGuard 6 ✓；
# 同时 BindingsService 重写后 8 ✓ 全绿（TD-01 清理）
```

### 前端联调

进入后台 → 点左栏「教材管理」 → 可见真实列表（状态过滤 / 新建 / 发布 / 下架）。
模态框创建校验：subject/publisher 客户端下拉收敛 + 服务端 DTO `@Matches` 白名单二次兜底。

### 技术债与后续

- `PATCH /admin/textbooks/:id` 目前仅允许改 `coverUrl`；"版本迁移/重建"是 Sprint 3 的单独工作流
- `reprocessing` 状态目前只从 DDL 兜底保留；Sprint 3 嵌入任务接入时由 worker 自动切换
- 员工管理（admin_user CRUD）归 root 角色，Sprint 3 前置
- 单元 / 知识点写路径 → Day 4 实现（借助教材已落地的角色 / 状态机模板）

### 下一步（Sprint 2 Day 4）

- 后端：`/admin/units`、`/admin/knowledge-points` 写路径（复用教材域模板）
- 前端：单元管理 / 知识点管理面板
- 出题引擎 PoC：运营端一键批量生成（Celery 异步 → problem 表）
