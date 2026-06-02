-- ================================================================
-- Sprint 2 Day 2 · 运营后台 admin_user 表 + 初始管理员种子
-- 执行：psql -U postgres -d app -f 0004_seed_admin.sql
-- 幂等：重复执行无副作用（CREATE TABLE IF NOT EXISTS + ON CONFLICT DO NOTHING）
--
-- 说明：
--   - 0001 的 DDL 当时没把 admin_user 表列进去（MVP 先做家长端）；
--     Sprint 2 Day 2 补入这张表 + 种子账号，属于 DDL 的后续追加，
--     上线前会回炉整合进 0001 的统一版本。
--   - 初始密码的 bcrypt hash 已下方写死（cost=10），上线前务必修改。
--     生成新 hash：
--       node -e "console.log(require('bcryptjs').hashSync('<新密码>',10))"
--     然后 UPDATE admin_user SET password_hash = '$2b$10$...' WHERE email='<你的邮箱>';
-- ================================================================

\echo '▸ Sprint 2 Day 2 · 建 admin_user 表 + 初始化 Joker 管理员账号...'

BEGIN;

-- 1. 建表（幂等）
CREATE TABLE IF NOT EXISTS admin_user (
  id            BIGSERIAL PRIMARY KEY,
  email         VARCHAR(128) UNIQUE NOT NULL,
  nickname      VARCHAR(64),
  password_hash VARCHAR(255) NOT NULL,             -- bcrypt $2b$... 60 char + margin
  role          VARCHAR(16) NOT NULL DEFAULT 'ops', -- 'root' | 'ops' | 'content'；MVP 三挡够
  status        VARCHAR(16) NOT NULL DEFAULT 'active',
  last_login_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (role IN ('root', 'ops', 'content')),
  CHECK (status IN ('active', 'disabled'))
);
COMMENT ON TABLE admin_user IS '运营后台管理员 / 邮箱密码登录，与家长端 parent_user 完全隔离';

CREATE INDEX IF NOT EXISTS idx_admin_email_active
  ON admin_user(email) WHERE status = 'active';

-- 2. 种子 Joker 的 root 账号（幂等：ON CONFLICT DO NOTHING）
-- 请将下方占位符替换为真实值后执行：
--   <your-email>        管理员邮箱
--   <your-nickname>     显示名称
--   <bcrypt-hash>       bcrypt 哈希（cost=10），生成命令见上方注释
INSERT INTO admin_user (email, nickname, password_hash, role, status)
VALUES (
  '<your-email>',
  '<your-nickname>',
  '<bcrypt-hash>',
  'root',
  'active'
)
ON CONFLICT (email) DO NOTHING;

COMMIT;

\echo '✔ admin_user 初始化完成，请确认已替换占位符并修改了默认密码。'
