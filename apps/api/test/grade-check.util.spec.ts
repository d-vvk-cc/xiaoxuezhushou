import { checkGradeBirthday } from '../src/children/grade-check.util';

describe('checkGradeBirthday', () => {
  const fixedNow = new Date('2026-04-22T00:00:00Z'); // 学年开始 = 2025-09-01

  it('二年级 + 2017-05-20：标准应 7 岁，实际 8 岁，偏差 1 → 无 warning', () => {
    const w = checkGradeBirthday(2, '2017-05-20', fixedNow);
    expect(w).toHaveLength(0);
  });

  it('一年级 + 2013-01-01：标准 6，实际 12，偏差 6 → 有 warning', () => {
    const w = checkGradeBirthday(1, '2013-01-01', fixedNow);
    expect(w).toHaveLength(1);
    expect(w[0].code).toBe('GRADE_AGE_MISMATCH');
    expect(w[0].meta).toMatchObject({ grade: 1, expectedAge: 6 });
  });

  it('六年级 + 2021-06-01：标准 11，实际 4，偏差 7 → 有 warning', () => {
    const w = checkGradeBirthday(6, '2021-06-01', fixedNow);
    expect(w).toHaveLength(1);
    expect(w[0].meta.actualAge).toBe(4);
  });

  it('非法 birthday：返回空数组（不炸）', () => {
    const w = checkGradeBirthday(3, 'not-a-date', fixedNow);
    expect(w).toEqual([]);
  });

  it('9 月之前用上一年的 9/1 为学年开始', () => {
    // 2026-04 → 学年开始 2025-09-01；2018-05 生的在那一天是 7 岁
    const w = checkGradeBirthday(2, '2018-05-01', fixedNow);
    expect(w).toHaveLength(0);
  });
});
