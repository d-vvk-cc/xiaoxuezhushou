import { Transform } from 'class-transformer';
import { IsInt, IsNotEmpty } from 'class-validator';

/**
 * GET /units?textbookId=<BIGINT 字符串或数字>
 *
 * 前端统一传字符串；服务端用 BigInt 查 Prisma（避免 JS Number 精度丢失）。
 */
export class ListUnitsQueryDto {
  @Transform(({ value }) => (value === undefined || value === null ? value : String(value)))
  @IsNotEmpty()
  textbookId!: string;

  // 预留：level（默认只查 1 = unit）；MVP 阶段不开
  @IsInt()
  level: number = 1;
}
