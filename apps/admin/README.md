# apps/admin · 运营后台（Next.js 14）

> Sprint 2 Day 2 交付。最小闭环：登录 → Dashboard → 退出。

## 本地启动

```bash
cd apps/admin
pnpm install
cp .env.example .env.local

# 先保证 apps/api 已起（:3000）并跑过 0004_seed_admin.sql
pnpm dev   # :3001
```

浏览器打开 http://localhost:3001 → 自动重定向到 `/dashboard` → 未登录跳 `/login`。

默认种子账号：

| 字段 | 值 |
|------|-----|
| 邮箱 | joker@xxkc.dev |
| 密码 | Joker2026! |

上线前务必改密码（见 `db/0004_seed_admin.sql` 注释）。

## 目录

```
apps/admin/
├── package.json / tsconfig / next.config.js / tailwind / postcss
├── .env.example
└── src/
    ├── app/
    │   ├── layout.tsx         # RootLayout + globals.css
    │   ├── globals.css        # Tailwind + 字体
    │   ├── page.tsx           # /  → redirect /dashboard
    │   ├── login/page.tsx     # /login
    │   └── dashboard/
    │       ├── layout.tsx     # 鉴权壳 + 侧栏 + header
    │       ├── page.tsx       # /dashboard 概览
    │       └── textbooks/page.tsx  # 占位，Day 3 开放
    ├── components/
    │   └── Sidebar.tsx
    └── lib/
        └── api.ts             # fetch 封装 + cookie token + 401 跳登录
```

## 鉴权流程（Sprint 2 Day 2）

1. `POST /api/v1/admin/auth/login` → 后端查 `admin_user` + bcrypt.compare + 签名 JWT（aud=admin）
2. 前端把 token 写到 `xxkc_admin_token` cookie（SameSite=Lax，TTL 约等于 JWT TTL）
3. Dashboard 下每个 page 走 `adminApi.me()` 拉 `/api/v1/admin/auth/me` 校验会话
4. 401 → 清 cookie → `router.replace('/login')`

**注意**：MVP cookie 不是 httpOnly（浏览器 JS 需要读 token 塞 Authorization 头）。上线前切换方案：
- 方案 A：httpOnly cookie + 后端读 cookie 代替 Authorization 头
- 方案 B：memory token + silent refresh

两者都是 Sprint 4 部署前的 hardening 动作。

## Sprint 2 Day 3 已交付

- **教材管理页**：`/dashboard/textbooks` 真实列表 + 状态过滤 + 新建弹窗 + 发布 / 下架按钮
- 走 `/api/v1/admin/textbooks` 全链路，状态机：`draft ↔ published ↔ retired`
- 后端 `@AdminRoles('root','ops')` 控制写权限；content 角色目前只读

面板交互要点：
- 新建默认 status=draft，需显式点「发布」才会对家长端可见
- 下架不影响已绑定孩子（绑定继续可做题）—— 避免运营误操作炸业务
- 唯一键命中（同 subject+publisher+grade+term+versionYear）给 `TEXTBOOK_EDITION_DUP`，UI 上以红字提示

## 后续

- Sprint 2 Day 4：「单元 / 知识点」CRUD 面板 + PDF 出题引擎
- Sprint 2 Day 5：家长端出题向导 PP-05
