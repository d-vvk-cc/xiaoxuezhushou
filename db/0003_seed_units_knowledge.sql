-- ================================================================
-- Sprint 2 Day 1 · 内容域种子扩充
--   1. 补齐北师大二下数学 8 单元（textbook_node level=1）
--   2. 把人教 + 北师大的单元 ↔ 知识点关联写入 node_knowledge
--   3. 示例单元置 status='published'，供 C 端小程序演示
-- 幂等：全部用 ON CONFLICT / NOT EXISTS 保护，可反复 psql -f 执行
-- 前置：0001_init_schema.sql + 0002_seed_master_data.sql 已跑过
-- ================================================================

BEGIN;

-- ----------------------------------------------------------------
-- 1) 北师大版二下数学 8 单元（与人教版同套知识体系，单元命名略不同）
-- ----------------------------------------------------------------
DO $$
DECLARE
  bsd_id BIGINT;
BEGIN
  SELECT id INTO bsd_id FROM textbook
   WHERE subject='math' AND publisher='bsd' AND grade=2 AND term=2 AND version_year=2024;

  IF bsd_id IS NULL THEN
    RAISE NOTICE '[seed-0003] 未找到北师大教材壳，先跑 0002 种子。';
  ELSE
    -- 避免重复插入：若已经有 level=1 的节点就整体跳过
    IF NOT EXISTS (SELECT 1 FROM textbook_node WHERE textbook_id = bsd_id AND level = 1) THEN
      INSERT INTO textbook_node(textbook_id, parent_id, level, idx, title, status) VALUES
        (bsd_id, NULL, 1, 1, '除法',                'reprocessing'),
        (bsd_id, NULL, 1, 2, '方向与位置',          'reprocessing'),
        (bsd_id, NULL, 1, 3, '生活中的大数',        'reprocessing'),
        (bsd_id, NULL, 1, 4, '测量',                'reprocessing'),
        (bsd_id, NULL, 1, 5, '加与减',              'reprocessing'),
        (bsd_id, NULL, 1, 6, '认识图形',            'reprocessing'),
        (bsd_id, NULL, 1, 7, '时 · 分 · 秒',        'reprocessing'),
        (bsd_id, NULL, 1, 8, '统计',                'reprocessing');
    END IF;
  END IF;
END $$;

-- ----------------------------------------------------------------
-- 2) 人教版 8 单元 ↔ 知识点映射（node_knowledge）
--    单元名对应 0002 中已插入的内容
-- ----------------------------------------------------------------
DO $$
DECLARE
  pep_id BIGINT;
BEGIN
  SELECT id INTO pep_id FROM textbook
   WHERE subject='math' AND publisher='pep' AND grade=2 AND term=2 AND version_year=2024;
  IF pep_id IS NULL THEN RETURN; END IF;

  -- 下方每段都是一个单元 → 对应的 kp code 列表
  -- 用 LATERAL 一口气批量 upsert 进 node_knowledge
  WITH unit_kp(unit_title, kp_codes) AS (
    VALUES
      ('数据收集整理',     ARRAY['MATH.G2T2.014']),
      ('表内除法（一）',    ARRAY['MATH.G2T2.010','MATH.G2T2.008']),
      ('图形的运动（一）',  ARRAY['MATH.G2T2.015']),
      ('表内除法（二）',    ARRAY['MATH.G2T2.010','MATH.G2T2.009']),
      ('混合运算',         ARRAY['MATH.G2T2.005','MATH.G2T2.006','MATH.G2T2.018','MATH.G2T2.019']),
      ('有余数的除法',      ARRAY['MATH.G2T2.011']),
      ('万以内数的认识',    ARRAY['MATH.G2T2.012','MATH.G2T2.013']),
      ('克和千克',         ARRAY['MATH.G2T2.016'])
  )
  INSERT INTO node_knowledge(node_id, kp_id)
  SELECT n.id, k.id
    FROM unit_kp u
    JOIN textbook_node n
      ON n.textbook_id = pep_id AND n.level = 1 AND n.title = u.unit_title
    JOIN LATERAL unnest(u.kp_codes) AS code(c) ON TRUE
    JOIN knowledge_point k ON k.code = code.c AND k.subject = 'math'
  ON CONFLICT (node_id, kp_id) DO NOTHING;
END $$;

-- ----------------------------------------------------------------
-- 3) 北师大版 8 单元 ↔ 知识点映射
-- ----------------------------------------------------------------
DO $$
DECLARE
  bsd_id BIGINT;
BEGIN
  SELECT id INTO bsd_id FROM textbook
   WHERE subject='math' AND publisher='bsd' AND grade=2 AND term=2 AND version_year=2024;
  IF bsd_id IS NULL THEN RETURN; END IF;

  WITH unit_kp(unit_title, kp_codes) AS (
    VALUES
      ('除法',             ARRAY['MATH.G2T2.010','MATH.G2T2.008','MATH.G2T2.009']),
      ('方向与位置',        ARRAY['MATH.G2T2.015']),
      ('生活中的大数',      ARRAY['MATH.G2T2.012','MATH.G2T2.013']),
      ('测量',             ARRAY['MATH.G2T2.016']),
      ('加与减',           ARRAY['MATH.G2T2.001','MATH.G2T2.002','MATH.G2T2.003','MATH.G2T2.004','MATH.G2T2.005','MATH.G2T2.006','MATH.G2T2.007']),
      ('认识图形',          ARRAY['MATH.G2T2.015']),
      ('时 · 分 · 秒',      ARRAY['MATH.G2T2.017']),
      ('统计',             ARRAY['MATH.G2T2.014'])
  )
  INSERT INTO node_knowledge(node_id, kp_id)
  SELECT n.id, k.id
    FROM unit_kp u
    JOIN textbook_node n
      ON n.textbook_id = bsd_id AND n.level = 1 AND n.title = u.unit_title
    JOIN LATERAL unnest(u.kp_codes) AS code(c) ON TRUE
    JOIN knowledge_point k ON k.code = code.c AND k.subject = 'math'
  ON CONFLICT (node_id, kp_id) DO NOTHING;
END $$;

-- ----------------------------------------------------------------
-- 4) 把两套教材壳 + 其 level=1 节点置为 published
--    让 C 端小程序可以直接看到完整单元列表，不用等 OCR 流水线
--    真实 OCR/校验通过的 Sprint 2 Day 4+ 覆盖这一步
-- ----------------------------------------------------------------
UPDATE textbook
   SET status = 'published'
 WHERE subject='math' AND publisher IN ('pep','bsd')
   AND grade = 2 AND term = 2 AND version_year = 2024
   AND status = 'draft';

UPDATE textbook_node
   SET status = 'published'
 WHERE level = 1
   AND status = 'reprocessing'
   AND textbook_id IN (
     SELECT id FROM textbook
      WHERE subject='math' AND publisher IN ('pep','bsd')
        AND grade=2 AND term=2 AND version_year=2024
   );

COMMIT;

-- ----------------------------------------------------------------
-- 验证（跑完看数量对得上就说明 seed 成功）
-- ----------------------------------------------------------------
-- SELECT t.publisher, count(*)
--   FROM textbook t JOIN textbook_node n ON n.textbook_id = t.id AND n.level = 1
--  WHERE t.subject='math' AND t.grade=2 AND t.term=2
--  GROUP BY t.publisher;
-- 期望：pep=8, bsd=8

-- SELECT t.publisher, n.title, count(nk.kp_id) AS kp_count
--   FROM textbook t
--   JOIN textbook_node n ON n.textbook_id = t.id AND n.level = 1
--   LEFT JOIN node_knowledge nk ON nk.node_id = n.id
--  WHERE t.subject='math' AND t.grade=2 AND t.term=2
--  GROUP BY t.publisher, n.title, n.idx
--  ORDER BY t.publisher, n.idx;
