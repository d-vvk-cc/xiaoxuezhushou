# Sprint 0 开工包

> 从零到本地能跑通，10 分钟。开工包内容自洽，不依赖会话记忆。

## 目录结构

```
开工包/
├── README.md                      ← 本文件（入口）
├── Phase6_Sprint规划_V1.md         ← 5 个 Sprint 详细拆解与验收标准
├── db/
│   ├── 0001_init_schema.sql       ← 15 张核心表建库脚本（可执行）
│   └── 0002_seed_master_data.sql  ← 数学/知识点/教材壳 seed
└── infra/
    ├── docker-compose.yml         ← PG16 + PGVector + Redis 本地一键起
    └── .env.example               ← 所有必需环境变量模板
```

## 10 分钟本地跑通

### 1. 起本地数据库（1 分钟）

```bash
cd 开工包/infra
cp .env.example .env      # 先用默认值即可
docker compose up -d      # 起 PostgreSQL 16 + PGVector + Redis 7
docker compose ps         # 看到 healthy 即可
```

如果要带 pgAdmin：`docker compose --profile dev-ui up -d` → http://localhost:5050

### 2. 初始化 schema（30 秒）

```bash
# 方式 A：从宿主机连进去执行
psql -h 127.0.0.1 -U postgres -d app -f ../db/0001_init_schema.sql
psql -h 127.0.0.1 -U postgres -d app -f ../db/0002_seed_master_data.sql

# 方式 B：容器内执行（免装 psql）
docker exec -i xxkc-postgres psql -U postgres -d app < ../db/0001_init_schema.sql
docker exec -i xxkc-postgres psql -U postgres -d app < ../db/0002_seed_master_data.sql
```

看到 `✓ schema 初始化完成：15 张核心表已就绪` 即完成。

### 3. 建 GitHub monorepo（5 分钟）

推荐结构：

```
xxkc/
├── apps/
│   ├── mp/                # Taro 4 小程序（家长端+孩子端同代码，主题切换）
│   ├── api/               # NestJS 核心业务
│   ├── gateway/           # llm-gateway 独立服务
│   ├── renderer/          # Puppeteer PDF 渲染服务
│   └── ops/               # Next.js 运营后台
├── packages/
│   ├── shared-types/      # API 请求/响应类型
│   ├── shared-config/     # 业务常量（对齐 .env）
│   └── shared-ui/         # 孩子端/家长端共享组件
├── db/
│   └── migrations/        # 后续迁移按 0003_xxx.sql 递增
├── docs/
│   ├── PRD_V1.0.docx
│   ├── ADR/               # 每条 ADR 独立 md
│   └── api.postman.json
├── .github/workflows/
│   └── ci.yml             # lint + test + build
├── pnpm-workspace.yaml
└── README.md
```

初始化命令：

```bash
mkdir xxkc && cd xxkc
pnpm init
# pnpm workspace
cat > pnpm-workspace.yaml <<EOF
packages:
  - 'apps/*'
  - 'packages/*'
EOF
```

### 4. 拷入文档与 schema

把本目录的 `开工包/db/*.sql` 搬到 monorepo 的 `db/migrations/`，把 `infra/docker-compose.yml` 搬到 monorepo 根。

其余 Phase 1~5 的产出物（PRD / ADR / Phase2~5 md / 原型 HTML）放到 monorepo 的 `docs/` 下，作为"唯一真源"。

### 5. 开始 Sprint 1

参见 `Phase6_Sprint规划_V1.md` 的 Sprint 1 章节：身份域 A1~A4 + 首页骨架，5 天闭环。

---

## 常见问题

**Q：为什么 PGVector 和主库合库，不怕一起挂吗？**
A：MVP 阶段合库运维成本低；V2 若向量数据 > 500 万可做迁移。见 ADR-007。

**Q：为什么不用 uni-app / 原生小程序？**
A：Taro 4 对 React 生态友好，长期可跨 H5；见 ADR-004。

**Q：Seed 数据里教材节点都是 reprocessing 状态，会不会影响开发？**
A：Sprint 2 的运营后台流程会把节点置为 published。Sprint 1 只涉及身份域，不依赖教材节点。

**Q：算法备案什么时候要做？**
A：上线前 60 天必须启动。Sprint 0 就先准备材料（不阻塞开发）。见 Phase5 合规底座。

---

## 参考文档（monorepo docs/ 下必备）

- `项目状态快照_V1.md` — 当前上下文
- `小学课程AI辅助学习小程序_PRD_V1.0.docx` — 业务规则单一真源
- `ADR索引_V1.md` — 10 条技术决策
- `Phase5_技术架构_V1.md` — 技术蓝图
- `Phase4_高保真原型_V1.html` — UI 基准
- `Phase2_流程设计_V1.md` + `Phase3_信息架构_V1.md` — 流程与 IA

每次开新会话先把"项目状态快照"发给 AI，即可无缝接手。
