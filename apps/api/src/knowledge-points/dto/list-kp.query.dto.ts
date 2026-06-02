import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class ListKpQueryDto {
  /** 按单元查：最常用 */
  @IsOptional()
  @Transform(({ value }) => (value === undefined || value === null ? value : String(value)))
  unitId?: string;

  /** 按学科兜底查（没 unitId 时必填） */
  @IsOptional()
  @IsString()
  subject?: string;

  @IsOptional()
  @IsNotEmpty()
  @IsString()
  /** 标题前缀模糊搜索 */
  q?: string;
}
