-- ================================================================
-- 种子数据 · 数学学科 + 知识点 + 人教/北师大二下教材壳
-- 执行前请确保已执行 0001_init_schema.sql
-- ================================================================

BEGIN;

-- ----------------------------------------------------------------
-- 知识点（数学 · 二年级下册范围）
-- ----------------------------------------------------------------
INSERT INTO knowledge_point(code, title, subject, description) VALUES
  ('MATH.G2T2.001', '100 以内加法', 'math', '不进位/进位加法'),
  ('MATH.G2T2.002', '100 以内减法', 'math', '不退位/退位减法'),
  ('MATH.G2T2.003', '进位加法', 'math', '个位满 10 进 1'),
  ('MATH.G2T2.004', '退位减法', 'math', '个位不够减，从十位借 1'),
  ('MATH.G2T2.005', '连加连减', 'math', '三数连续加减'),
  ('MATH.G2T2.006', '加减混合', 'math', '一步加一步减或反之'),
  ('MATH.G2T2.007', '估算', 'math', '凑整数估算结果范围'),
  ('MATH.G2T2.008', '表内乘法（2~6）', 'math', '乘法口诀 2~6'),
  ('MATH.G2T2.009', '表内乘法（7~9）', 'math', '乘法口诀 7~9'),
  ('MATH.G2T2.010', '表内除法', 'math', '平均分与除法的关系'),
  ('MATH.G2T2.011', '余数的除法', 'math', '有余数的除法'),
  ('MATH.G2T2.012', '万以内数的认识', 'math', '数位 · 读法 · 写法'),
  ('MATH.G2T2.013', '比较大小', 'math', '万以内整数比较'),
  ('MATH.G2T2.014', '简单统计', 'math', '数据收集与简单条形图'),
  ('MATH.G2T2.015', '认识图形', 'math', '角 · 直角 · 锐角 · 钝角'),
  ('MATH.G2T2.016', '长度单位', 'math', '米 · 厘米 · 毫米换算'),
  ('MATH.G2T2.017', '时间单位', 'math', '时 · 分 · 秒'),
  ('MATH.G2T2.018', '简单应用题', 'math', '加减乘除单步应用题'),
  ('MATH.G2T2.019', '两步应用题', 'math', '两步运算应用题'),
  ('MATH.G2T2.020', '找规律', 'math', '数列与图形规律')
ON CONFLICT (code) DO NOTHING;

-- ----------------------------------------------------------------
-- 教材壳（人教 + 北师大 数学二下 2024 版）
-- 状态为 draft，待运营后台 OCR + 人工校验后置为 published
-- ----------------------------------------------------------------
INSERT INTO textbook(subject, publisher, grade, term, version_year, status, cover_url)
VALUES
  ('math', 'pep', 2, 2, 2024, 'draft', NULL),
  ('math', 'bsd', 2, 2, 2024, 'draft', NULL)
ON CONFLICT (subject, publisher, grade, term, version_year) DO NOTHING;

-- ----------------------------------------------------------------
-- 人教版二下的 8 个单元（示例 · 以实际教材目录为准）
-- ----------------------------------------------------------------
DO $$
DECLARE
  pep_id BIGINT;
BEGIN
  SELECT id INTO pep_id FROM textbook
   WHERE subject='math' AND publisher='pep' AND grade=2 AND term=2 AND version_year=2024;

  IF pep_id IS NOT NULL THEN
    INSERT INTO textbook_node(textbook_id, parent_id, level, idx, title, status) VALUES
      (pep_id, NULL, 1, 1, '数据收集整理',            'reprocessing'),
      (pep_id, NULL, 1, 2, '表内除法（一）',          'reprocessing'),
      (pep_id, NULL, 1, 3, '图形的运动（一）',        'reprocessing'),
      (pep_id, NULL, 1, 4, '表内除法（二）',          'reprocessing'),
      (pep_id, NULL, 1, 5, '混合运算',                'reprocessing'),
      (pep_id, NULL, 1, 6, '有余数的除法',            'reprocessing'),
      (pep_id, NULL, 1, 7, '万以内数的认识',          'reprocessing'),
      (pep_id, NULL, 1, 8, '克和千克',                'reprocessing');
  END IF;
END $$;

COMMIT;
