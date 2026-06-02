-- ================================================================
-- 小学课程 AI 辅助学习小程序 · 初始化 Schema V1
-- 执行：psql -U postgres -d app -f 0001_init_schema.sql
-- 前置：已安装 pgvector 扩展（docker 镜像 pgvector/pgvector:pg16）
-- ================================================================

\echo '▸ 开始初始化 schema...'

BEGIN;

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ================================================================
-- 身份域
-- ================================================================

CREATE TABLE parent_user (
  id               BIGSERIAL PRIMARY KEY,
  union_id         VARCHAR(64) UNIQUE NOT NULL,
  phone_e164       VARCHAR(20) UNIQUE NOT NULL,
  nickname         VARCHAR(64),
  avatar_url       TEXT,
  city             VARCHAR(32),
  consent_version  SMALLINT NOT NULL DEFAULT 1,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at       TIMESTAMPTZ
);
COMMENT ON TABLE parent_user IS '家长用户 / 账号主体';

CREATE TABLE child_profile (
  id               BIGSERIAL PRIMARY KEY,
  parent_id        BIGINT NOT NULL REFERENCES parent_user(id),
  nickname         VARCHAR(32) NOT NULL,
  birth_ym         DATE NOT NULL,
  grade            SMALLINT NOT NULL CHECK (grade BETWEEN 1 AND 6),
  term             SMALLINT NOT NULL CHECK (term IN (1, 2)),
  avatar_url       TEXT,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at       TIMESTAMPTZ
);
CREATE INDEX idx_child_parent ON child_profile(parent_id) WHERE deleted_at IS NULL;
COMMENT ON TABLE child_profile IS '孩子档案（每家长最多 5 个，上限由应用层校验）';

-- ================================================================
-- 内容域
-- ================================================================

CREATE TABLE textbook (
  id               BIGSERIAL PRIMARY KEY,
  subject          VARCHAR(16) NOT NULL,
  publisher        VARCHAR(32) NOT NULL,
  grade            SMALLINT NOT NULL,
  term             SMALLINT NOT NULL,
  version_year     SMALLINT NOT NULL,
  status           VARCHAR(16) NOT NULL DEFAULT 'draft',
  cover_url        TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (status IN ('draft','reprocessing','published','retired'))
);
CREATE UNIQUE INDEX uq_textbook_edition
  ON textbook(subject, publisher, grade, term, version_year);

CREATE TABLE textbook_node (
  id               BIGSERIAL PRIMARY KEY,
  textbook_id      BIGINT NOT NULL REFERENCES textbook(id),
  parent_id        BIGINT REFERENCES textbook_node(id),
  level            SMALLINT NOT NULL CHECK (level IN (1, 2, 3)),
  idx              SMALLINT NOT NULL,
  title            VARCHAR(128) NOT NULL,
  page_range       INT4RANGE,
  status           VARCHAR(16) NOT NULL DEFAULT 'reprocessing',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (status IN ('reprocessing','published','retired'))
);
CREATE INDEX idx_node_textbook ON textbook_node(textbook_id, parent_id);
CREATE INDEX idx_node_published ON textbook_node(textbook_id) WHERE status = 'published';
COMMENT ON TABLE textbook_node IS '教材树 level: 1=unit 2=lesson 3=page';

CREATE TABLE knowledge_point (
  id               BIGSERIAL PRIMARY KEY,
  code             VARCHAR(32) UNIQUE NOT NULL,
  title            VARCHAR(64) NOT NULL,
  subject          VARCHAR(16) NOT NULL,
  description      TEXT
);

CREATE TABLE node_knowledge (
  node_id          BIGINT NOT NULL REFERENCES textbook_node(id),
  kp_id            BIGINT NOT NULL REFERENCES knowledge_point(id),
  PRIMARY KEY(node_id, kp_id)
);

CREATE TABLE child_textbook_binding (
  id               BIGSERIAL PRIMARY KEY,
  child_id         BIGINT NOT NULL REFERENCES child_profile(id),
  subject          VARCHAR(16) NOT NULL,
  textbook_id      BIGINT NOT NULL REFERENCES textbook(id),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(child_id, subject)
);

CREATE TABLE textbook_chunk (
  id               BIGSERIAL PRIMARY KEY,
  node_id          BIGINT NOT NULL REFERENCES textbook_node(id),
  content          TEXT NOT NULL,
  embedding        vector(1536),
  tokens           INT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_chunk_node ON textbook_chunk(node_id);
CREATE INDEX idx_chunk_embed ON textbook_chunk
  USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- ================================================================
-- 题目域
-- ================================================================

CREATE TABLE problem (
  id               BIGSERIAL PRIMARY KEY,
  subject          VARCHAR(16) NOT NULL,
  publisher        VARCHAR(32),
  grade            SMALLINT NOT NULL,
  term             SMALLINT NOT NULL,
  node_id          BIGINT REFERENCES textbook_node(id),
  kp_ids           BIGINT[] NOT NULL,
  type             VARCHAR(16) NOT NULL CHECK (type IN ('choice','fill','judge')),
  difficulty       SMALLINT NOT NULL CHECK (difficulty BETWEEN 1 AND 5),
  stem             TEXT NOT NULL,
  options          JSONB,
  answer           JSONB NOT NULL,
  analysis         TEXT,
  source           VARCHAR(16) NOT NULL CHECK (source IN ('ai','contributor','ops')),
  quality          VARCHAR(16) NOT NULL DEFAULT 'generated'
                    CHECK (quality IN ('generated','reviewed','retired','under_review')),
  contributor_id   BIGINT REFERENCES parent_user(id),
  report_count     INT NOT NULL DEFAULT 0,
  pass_rate        REAL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_problem_lookup
  ON problem(subject, publisher, grade, term, node_id, quality);
CREATE INDEX idx_problem_kp ON problem USING gin(kp_ids);
CREATE INDEX idx_problem_reviewed
  ON problem(node_id) WHERE quality = 'reviewed';

-- ================================================================
-- 练习与错题域
-- ================================================================

CREATE TABLE quiz_set (
  id               BIGSERIAL PRIMARY KEY,
  child_id         BIGINT NOT NULL REFERENCES child_profile(id),
  mode             VARCHAR(16) NOT NULL CHECK (mode IN ('pdf','online')),
  node_id          BIGINT REFERENCES textbook_node(id),
  problem_ids      BIGINT[] NOT NULL,
  difficulty_mix   JSONB NOT NULL,
  status           VARCHAR(16) NOT NULL DEFAULT 'generating'
                    CHECK (status IN ('generating','ready','grading','done','failed','grading_failed')),
  pdf_url          TEXT,
  points_cost      INT NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at      TIMESTAMPTZ
);
CREATE INDEX idx_quiz_set_child ON quiz_set(child_id, created_at DESC);

CREATE TABLE attempt (
  id               BIGSERIAL PRIMARY KEY,
  quiz_set_id      BIGINT NOT NULL REFERENCES quiz_set(id),
  problem_id       BIGINT NOT NULL REFERENCES problem(id),
  child_id         BIGINT NOT NULL REFERENCES child_profile(id),
  user_answer      JSONB,
  is_correct       BOOLEAN,
  is_first_wrong   BOOLEAN NOT NULL DEFAULT FALSE,
  grading_status   VARCHAR(16) NOT NULL DEFAULT 'ok'
                    CHECK (grading_status IN ('ok','failed','manual')),
  time_spent_ms    INT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_attempt_set ON attempt(quiz_set_id);
CREATE INDEX idx_attempt_child ON attempt(child_id, created_at DESC);

CREATE TABLE wrong_item (
  id               BIGSERIAL PRIMARY KEY,
  child_id         BIGINT NOT NULL REFERENCES child_profile(id),
  problem_id       BIGINT NOT NULL REFERENCES problem(id),
  status           VARCHAR(16) NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active','graduated')),
  wrong_count      INT NOT NULL DEFAULT 1,
  correct_streak   INT NOT NULL DEFAULT 0,
  last_wrong_at    TIMESTAMPTZ,
  source_retired   BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE(child_id, problem_id)
);
CREATE INDEX idx_wrong_child_status ON wrong_item(child_id, status);

-- ================================================================
-- 积分与订单域
-- ================================================================

CREATE TABLE points_account (
  parent_id        BIGINT PRIMARY KEY REFERENCES parent_user(id),
  balance          INT NOT NULL DEFAULT 0 CHECK (balance >= 0),
  total_earned     INT NOT NULL DEFAULT 0,
  total_spent      INT NOT NULL DEFAULT 0,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE points_ledger (
  id               BIGSERIAL PRIMARY KEY,
  parent_id        BIGINT NOT NULL REFERENCES parent_user(id),
  delta            INT NOT NULL,
  reason           VARCHAR(32) NOT NULL,
  ref_type         VARCHAR(16),
  ref_id           BIGINT,
  balance_after    INT NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_ledger_parent ON points_ledger(parent_id, created_at DESC);

CREATE TABLE payment_order (
  id               BIGSERIAL PRIMARY KEY,
  parent_id        BIGINT NOT NULL REFERENCES parent_user(id),
  out_trade_no     VARCHAR(64) UNIQUE NOT NULL,
  transaction_id   VARCHAR(64) UNIQUE,
  amount_cents     INT NOT NULL CHECK (amount_cents > 0),
  points_granted   INT NOT NULL,
  status           VARCHAR(16) NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending','paid','timeout','refunding','refunded')),
  paid_at          TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_order_parent ON payment_order(parent_id, created_at DESC);
CREATE INDEX idx_order_pending ON payment_order(created_at) WHERE status = 'pending';

-- ================================================================
-- 合规 / 日志
-- ================================================================

CREATE TABLE llm_call_log (
  id               BIGSERIAL PRIMARY KEY,
  parent_id        BIGINT,
  child_id         BIGINT,
  scene            VARCHAR(32) NOT NULL,
  model            VARCHAR(32) NOT NULL,
  prompt_sha       CHAR(64) NOT NULL,
  prompt_version   VARCHAR(16) NOT NULL,
  token_in         INT,
  token_out        INT,
  latency_ms       INT,
  safety_pass      BOOLEAN,
  fallback_used    VARCHAR(32),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_llm_log_created ON llm_call_log(created_at);
CREATE INDEX idx_llm_log_scene ON llm_call_log(scene, created_at DESC);
COMMENT ON TABLE llm_call_log IS '深度合成日志，合规留存 ≥ 6 个月';

-- ================================================================
-- updated_at 触发器
-- ================================================================

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_parent_user_upd
  BEFORE UPDATE ON parent_user
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_points_account_upd
  BEFORE UPDATE ON points_account
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;

\echo '✓ schema 初始化完成：15 张核心表已就绪'
