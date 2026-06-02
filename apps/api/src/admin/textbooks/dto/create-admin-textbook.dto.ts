import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

/**
 * POST /admin/textbooks
 *
 * 字段约束对齐 0001 DDL：
 *   - status 默认 'draft'（控制器层不接受 status，避免运营"直接建成 published"）
 *   - 唯一键 (subject, publisher, grade, term, version_year) 由 DB 兜底，
 *     service 前置查一次给出清晰错误
 *
 * subject/publisher 用字符串白名单，避免误入库。
 * MVP 只支持 math + pep/bsd，后续多学科再扩。
 */
export class CreateAdminTextbookDto {
  @Matches(/^(math)$/, { message: 'subject 目前仅支持 math' })
  subject!: string;

  @Matches(/^(pep|bsd)$/, { message: 'publisher 目前仅支持 pep / bsd' })
  publisher!: string;

  @IsInt()
  @Min(1)
  @Max(6)
  grade!: number;

  @IsInt()
  @Min(1)
  @Max(2)
  term!: number;

  @IsInt()
  @Min(2000)
  @Max(2100)
  versionYear!: number;

  @IsOptional()
  @IsString()
  coverUrl?: string;
}
