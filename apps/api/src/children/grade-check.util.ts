/**
 * 年级 ↔ 生日一致性软提示。
 *
 * 规则：
 *   中国小学按 9/1 入学；一年级标准起始年龄 = 6 周岁（9/1 前）。
 *   因此标准 "学年龄" = grade + 5。
 *   实际学年龄 = floor((学年开始日 - 生日) / 年)。
 *   两者偏差 >= 2 年，返回 warning（不 block 写入）。
 *
 * 入参 birthday 为 ISO 日期字符串，例如 "2017-05-20"。
 * 入参 now 便于测试固定时间，默认 new Date()。
 */
export interface GradeCheckWarning {
  code: 'GRADE_AGE_MISMATCH';
  message: string;
  meta: {
    grade: number;
    expectedAge: number;
    actualAge: number;
  };
}

export function checkGradeBirthday(
  grade: number,
  birthdayIso: string,
  now: Date = new Date(),
): GradeCheckWarning[] {
  const birthday = new Date(birthdayIso);
  if (Number.isNaN(birthday.getTime())) return [];

  // 本学年开始日：若当前月份 < 9，按上一年的 9/1；否则当年的 9/1
  const yearForStart = now.getMonth() + 1 < 9 ? now.getFullYear() - 1 : now.getFullYear();
  const schoolYearStart = new Date(yearForStart, 8, 1); // 月份 0-based，8=9 月

  // 学年开始日与生日相差的整年数
  let actualAge = schoolYearStart.getFullYear() - birthday.getFullYear();
  const beforeBirthday =
    schoolYearStart.getMonth() < birthday.getMonth() ||
    (schoolYearStart.getMonth() === birthday.getMonth() &&
      schoolYearStart.getDate() < birthday.getDate());
  if (beforeBirthday) actualAge -= 1;

  const expectedAge = grade + 5; // 一年级(1) 对应 6 岁
  const diff = Math.abs(expectedAge - actualAge);

  if (diff >= 2) {
    return [
      {
        code: 'GRADE_AGE_MISMATCH',
        message: `年级与生日可能不一致：${grade} 年级预期约 ${expectedAge} 岁，实际约 ${actualAge} 岁`,
        meta: { grade, expectedAge, actualAge },
      },
    ];
  }
  return [];
}
