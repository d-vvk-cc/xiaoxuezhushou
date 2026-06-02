# Phase 6 · Sprint 规划 V1

> 从技术架构到可演示 MVP 内测版的 5 个 Sprint 拆解。每个 Sprint 末端必须有一个**端到端可演示的闭环**，不留半成品。
>
> **Appetite 管理**：预算 5 周，溢出即缩范围，不延期。

---

## Sprint 0 · 开工准备（0.5 天 · 本周内）

**目标**：真实写代码之前把"账号 / 代码仓库 / 开发环境"扫清。

### Tasks（并行，可多开浏览器）

| # | 任务 | 工时 | 负责 |
|---|------|-----|-----|
| S0-1 | 申请微信小程序账号（教育类目） | 15 分钟 + 等 3~7 天 | Joker |
| S0-2 | 注册阿里云账号，开 ACR/ACK/RDS/OSS | 30 分钟 | Joker |
| S0-3 | 注册阿里百炼（Qwen） + 火山方舟（豆包） | 20 分钟 | Joker |
| S0-4 | 注册微信支付普通商户（等 3~7 天） | 30 分钟 + 等 | Joker |
| S0-5 | 算法备案材料开工（不等上线） | 4 小时 | Joker + 法务 |
| S0-6 | 创建 GitHub monorepo + 保护 main 分支 | 15 分钟 | Joker |
| S0-7 | 本地跑通 `docker compose up`（见开工包/infra） | 30 分钟 | Joker |
| S0-8 | 执行 `db/0001_init_schema.sql` 建表 | 5 分钟 | Joker |
| S0-9 | 配置 GitHub Actions CI（lint + test + build） | 2 小时 | AI 协助 |

**Sprint 0 出口标准**：本地 `docker compose up -d`，执行 `psql -f db/0001_init_schema.sql` 全部 15 表建好，git 仓库 main 分支有 CI 保护。

---

## Sprint 1 · 身份域 · 5 天

**目标**：一个真实家长可以用手机微信打开小程序 → 授权 → 绑手机号 → 创建孩子档案 → 为孩子绑教材。

### Stories & Acceptance

| US | 描述 | DoD（完成标准） |
|----|------|----------------|
| US-1 | 家长通过微信授权登录 | A1 接口通过；JWT 签发；异常：授权拒绝跳引导 |
| US-2 | 家长绑定手机号 | A2 接口通过；60s 限频；手机号占用返 1004 |
| US-3 | 家长建孩子档案（上限 5） | A3 通过；超过 5 返 2001；年级生日冲突软提示 |
| US-4 | 为孩子绑数学教材 | A4 通过；同学科二绑返 2003 |
| US-5 | 家长端首页骨架（PP-02） | 展示档案切换 + 两个模式入口（禁用态） |

### 产出物

- `packages/api/src/auth/` + `src/children/` 模块（NestJS）
- `packages/mp/pages/auth/`、`pages/home/`、`pages/child/edit/`（Taro）
- 单测覆盖率 ≥ 70%
- Postman collection `docs/api.postman.json` 涵盖 A1~A4

**Sprint 1 出口标准**：在真实微信 + 真实手机号下走一次完整入驻（本地 mock 微信支付）。

---

## Sprint 2 · 内容域 · 5 天

**目标**：运营后台上传一本数学教材（PDF）→ 自动拆单元 + OCR + 向量化 → 生成可用于 RAG 的 chunk。

### Stories & Acceptance

| US | 描述 | DoD |
|----|------|-----|
| US-6 | 运营后台登录（邮箱密码） | 非微信授权，独立鉴权 |
| US-7 | 上传教材扫描 PDF → OSS | 带水印 + 仅内部访问 |
| US-8 | 调用 OCR + 版面分析 → 按单元/课时切分 | 人工补标兜底，< 0.8 置信度进人工队列 |
| US-9 | 生成向量 embedding 存 PGVector | 按 chunk 入 `textbook_chunk` |
| US-10 | 运营校验 → 节点 status=published 才对 C 端可见 | 草稿/审核中 C 端拦截 |

### 产出物

- `packages/ops/` Next.js 后台骨架 + 教材上传页 + 校验页
- `packages/api/src/textbook/` + `src/ingest/`（异步管线）
- 种子教材：人教版二下数学（1 册先跑通）
- CI 里加一个"从 seed PDF 跑完整 pipeline"的 e2e 测试

**Sprint 2 出口标准**：一本教材从 PDF 到 RAG 可检索，运营后台可以浏览到 20+ 个 published 节点。

---

## Sprint 3 · llm-gateway + 模式一 PDF · 7 天

**目标**：家长在小程序点"PDF 出题"→ 异步生成 10 道题 → Puppeteer 渲染 PDF → 订阅消息通知 → 下载。

### Stories & Acceptance

| US | 描述 | DoD |
|----|------|-----|
| US-11 | llm-gateway 服务（Qwen 主 + 豆包备） | 统一接口 + 降级 + 重试 + 日志入 `llm_call_log` |
| US-12 | 接入阿里云 AIGC + 自建词表双层过滤 | 出口强制拦截，违规必重试 |
| US-13 | Q1/Q2 接口 + quiz_set 状态机 | 命中共享库 ≥ 5 道优先；免费 3 套/日额度用 Redis |
| US-14 | Puppeteer 渲染服务 + Redis Stream 消费 | 水印 + 答题格 + 页眉页脚 |
| US-15 | 家长端出题向导（PP-05）+ 等待页（PP-06） | 进度提示 + 异步完成推送 |
| US-16 | 微信订阅消息模板申请 + 触达 | 生成完成 + 支付成功两个模板 |

### 产出物

- `packages/gateway/`（独立 llm-gateway 服务）
- `packages/renderer/`（独立 Puppeteer 服务）
- 模式一端到端通跑

**Sprint 3 出口标准**：在真实小程序里走完"选教材 → 选题量 → 生成 → 下载 PDF"，PDF 可打印可用。

---

## Sprint 4 · 模式二互动 + 错题本 · 7 天

**目标**：孩子做一次在线互动 → 规则判分 + LLM 讲解 → 错题自动入库 → 可再练。

### Stories & Acceptance

| US | 描述 | DoD |
|----|------|-----|
| US-17 | Q3 预扣积分（Redis lua 原子） | 失败全退；幂等 |
| US-18 | Q4 判分（选择/填空/判断规则引擎） | 10s 内多次点选视为乱点不累积奖励 |
| US-19 | Q5 结算 + 按知识点聚合讲解 + 评语 | 讲解失败降级模板；评语命中禁词降级 |
| US-20 | 错题自动入 `wrong_item` + 去重合并 | 24h 内同题合并；毕业判定连续 2 次正确 |
| US-21 | 孩子端答题页（CP-03）+ 成绩单（CP-06）+ 讲解页（CP-07） | 全部按 Phase 4 原型实现 |
| US-22 | 错题再练（CP-09）三道同知识点 | 与 US-20 闭环 |
| US-23 | 护眼拦截器（30 分钟强休 + 单日上限） | 独立中间件监听 |

### 产出物

- `packages/api/src/study/` 完整模块
- 孩子端 UI 全量
- 错题流转 e2e 测试

**Sprint 4 出口标准**：孩子做一轮 10 题，过程流畅；错题次日能复练；家长端报告页有数据。

---

## Sprint 5 · 积分支付 + 合规三件套 · 5 天

**目标**：家长能充值 → 收到积分 → 消费 → 异常退回；算法备案号、AI 生成标识、冷静期退款三件套齐全。

### Stories & Acceptance

| US | 描述 | DoD |
|----|------|-----|
| US-24 | P1 创建订单 + 调起微信支付 JSAPI | 金额 > 10 元二次验证 |
| US-25 | P2 回调幂等处理 | 重复回调返成功不重发；`transaction_id` 唯一 |
| US-26 | 对账任务（每 5 分钟扫 pending 超时） | 15 分钟未回调转人工队列 |
| US-27 | 积分中心页（PP-10）+ 收银台（PP-11） | 按 PRD 5 档积分包 |
| US-28 | 冷静期 7 日退款 | 未消耗全退；消耗扣除后退余 |
| US-29 | 合规三件套 | 算法备案号全局展示 + `<AiTag>` 组件 + 设置页"消费上限/学习时长上限" |
| US-30 | 家长端设置页（PP-13）+ 关于我们（PP-15） | 用户协议 + 隐私政策链接 |

### 产出物

- 完整支付闭环 + 对账任务
- 合规自检清单（对照 PRD 7.4 + 附录）

**Sprint 5 出口标准**：真实微信支付打款走通；算法备案材料全部齐全可提交；准备进入 Phase 7 集成联调。

---

## 跨 Sprint 的横切事项

| 事项 | 负责 Sprint | 说明 |
|------|-----------|------|
| 单测覆盖率 ≥ 70% | 每个 | CI 里硬门禁 |
| DDL 变更走 migration | 每个 | 不允许手动改 prod 库 |
| 每个接口必须有 Postman 用例 | 每个 | 随代码提交 |
| 提示词版本化（prompt_version 字段） | Sprint 3 起 | 写入 `llm_call_log` |
| 监控告警配置 | Sprint 3 起 | 钉钉机器人 + Prometheus 指标 |

---

## Go/No-Go 关卡

| 关卡 | 条件 | 不达标处置 |
|------|------|----------|
| Sprint 1 结束 | 入驻闭环跑通 | 延 1 天，否则换方案 |
| Sprint 2 结束 | 1 本教材 RAG 可用 | 退回 PRD 检查合规假设 |
| Sprint 3 结束 | PDF 可打印 | 是 MVP 生命线，不允许失败 |
| Sprint 4 结束 | 错题闭环 | 可以取消护眼拦截以保主线 |
| Sprint 5 结束 | 支付+合规齐全 | 合规不齐 **绝不上线** |

---

## 开工包内容速览

本 `开工包/` 目录已附带：

- `infra/docker-compose.yml`：一键起 PG16 + PGVector + Redis 7
- `infra/.env.example`：所有必需环境变量清单
- `db/0001_init_schema.sql`：15 张表 DDL + 索引 + 约束，可直接 psql 执行
- `db/0002_seed_master_data.sql`：学科/知识点/教材版本的 seed 数据（数学二下）
- `README.md`：10 分钟从 0 到本地跑通

Sprint 1 第一天即可开始写代码。
