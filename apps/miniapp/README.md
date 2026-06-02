# apps/miniapp · 家长端微信小程序（Taro 4 · React · TS）

> Sprint 1 Day 5 交付。对齐 Phase 3 信息架构的 **PP-01（入驻）+ PP-02（首页）**，可联调 `apps/api` 的 Day 1~4 接口。

## 前置条件

- Node 20（与 apps/api 同版本）
- pnpm 9
- 微信开发者工具（下载 https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html，选稳定版 ≥ 1.06）
- apps/api 已启动（`http://127.0.0.1:3000`，`MOCK_WX=true`）

## 本地启动（5 步）

```bash
# 1. 在 monorepo 根安装依赖
cd apps/miniapp
pnpm install          # 第一次会把 @tarojs/* 拉全

# 2. 构建 → 输出到 dist/（watch 模式下改动自动重编）
pnpm dev

# 3. 打开微信开发者工具 → 导入项目
#    项目目录：选 apps/miniapp 根（它会按 project.config.json 把
#    miniprogramRoot 指向 dist/）
#    AppID：测试号（工具左下角"测试号"即可，不用真 AppID）

# 4. 如果请求被 urlCheck 挡住：
#    开发者工具 → 详情 → 本地设置 → 勾"不校验合法域名..."
#    （project.config.json 里已预设 urlCheck=false，新项目会自动勾上）

# 5. 点"微信一键登录" → 进入首页 → 添加孩子 → 选教材
```

## 联调顺序（沙箱模式）

```
apps/api (MOCK_WX=true, MOCK_SMS=true)
    │
    ▼ POST /auth/wx-login   (Taro.login 的 wx code 被后端 mock 成 sha256 unionId)
    │
    ▼ 返回 token + parentUser
    │
    ▼ [可选] POST /auth/send-sms-code + /auth/bind-phone
    │        └ 验证码在 apps/api 终端日志里：[MOCK-SMS] → 13800138000 code=123456
    ▼
PP-02 首页
    │
    ▼ GET /children  → 空态 → 点"添加第一个孩子"
    │
    ▼ POST /children  → 返回 { child, warnings[] }
    │
    ▼ 重定向到 binding-pick → GET /textbooks → 选人教/北师大
    │
    ▼ POST /children/:id/bindings → 回首页
```

## 页面结构

| 路由 | Phase 3 编号 | 功能 |
|------|------------|------|
| `pages/onboard/index` | PP-01 | wx.login → /auth/wx-login → 可选 bind-phone；已登录 + 已绑手机号直接跳首页 |
| `pages/home/index` | PP-02 | 孩子 chip 切换 · 主教材卡片 · 2 模式入口（PDF/在线互动占位）· 错题本/报告占位；拉不到手机号有顶 banner 引导去绑 |
| `pages/child-edit/index` | — | 昵称/性别/年级/生日 → POST /children；年级-生日 warning 弹 modal 不阻断；CHILD_LIMIT_REACHED 有独立 modal |
| `pages/binding-pick/index` | — | 出版社切换 + 选中 textbook → POST /children/:id/bindings；TEXTBOOK_BINDING_DUP 单独 toast |

## 目录结构

```
apps/miniapp/
├── src/
│   ├── app.tsx / app.config.ts / app.scss         # 入口 + design tokens CSS vars
│   ├── pages/
│   │   ├── onboard/     (PP-01)
│   │   ├── home/        (PP-02)
│   │   ├── child-edit/
│   │   └── binding-pick/
│   ├── services/api.ts                             # Taro.request 封装 + BusinessError + 领域接口
│   └── stores/auth.ts                              # token + parentUser 的 Storage 持久化
├── config/index.ts                                 # Taro 构建配置
├── types/env.d.ts                                  # process.env.XXKC_API_BASE
├── project.config.json
├── package.json
└── tsconfig.json
```

## 约定

**API 基址**

`process.env.XXKC_API_BASE` 在 `config/index.ts` 里注入（默认 `http://127.0.0.1:3000/api/v1`）。
真机联调时改成内网穿透地址：

```bash
# 例：借 frp / ngrok 把本机 :3000 映射出来
XXKC_API_BASE=https://xxkc-dev.yourdomain.com/api/v1 pnpm dev
```

**响应协议**

后端统一 `{ ok: true, data }` / `{ ok: false, code, errorKey, message }`。
`services/api.ts` 里 `request()` 会：
- 成功：剥到 `data` 返给调用方
- 401 / `UNAUTHORIZED`：清本地 token + `reLaunch` 到 onboard
- 其他失败：统一 `Taro.showToast({ icon: 'none' })` + 抛 `BusinessError`

页面层只在 **想做定制话术** 时 `catch` 具体 `errorKey`（例：CHILD_LIMIT_REACHED / TEXTBOOK_BINDING_DUP），其余让拦截器兜底。

**样式**

Design tokens 写在 `app.scss` 的 `page{ ... }` 里（小程序全局 CSS 变量只认 `page` 作为根），BEM 命名。
严格对齐 `Phase4_视觉语言_V1.md`：主色 `#3E7BFA`、字号系统字体栈、圆角 12/16。

## 已知限制（Sprint 1 出口不覆盖）

- 没接入错题本 / 报告 / 我的 3 个一级 tab（Phase 3 IA 预留 4 tab，MVP 只做 1）
- 孩子头像目前用 emoji 占位，真正做上传走云存储在 Sprint 2
- binding-pick 默认筛 `subject=math, grade=2, term=2`——Sprint 2 会接上选孩子年级动态联动
- 没有统一的 loading skeleton 组件，用 `加载中…` 纯文本兜底
- 没有 H5/RN 编译目标（只保 weapp，其它 Taro 脚本可随时开）

## 跑测

MVP 阶段不在小程序层单测（跑一次比手点还贵）；核心业务逻辑在 `apps/api` 有 40+ 单测兜底。
Sprint 2 加 `@tarojs/test-utils-react` 做关键页面组件测试。
