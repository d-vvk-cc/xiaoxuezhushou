import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

/**
 * 后台教材列表查询。
 * 与家长端只看 published 不同，后台默认返回所有 status，
 * 仅当显式传 status 时才过滤。
 */
export class ListAdminTextbooksQueryDto {
  @IsOptional()
  @IsString()
  subject?: string;

  @IsOptional()
  @IsString()
  publisher?: string;

  @IsOptional()
  @Transform(({ value }) => (value === '' || value === undefined || value === null ? undefined : Number(value)))
  @IsInt()
  @Min(1)
  @Max(6)
  grade?: number;

  @IsOptional()
  @Transform(({ value }) => (value === '' || value === undefined || value === null ? undefined : Number(value)))
  @IsInt()
  @Min(1)
  @Max(2)
  term?: number;

  @IsOptional()
  @IsIn(['draft', 'reprocessing', 'published', 'retired'])
  status?: 'draft' | 'reprocessing' | 'published' | 'retired';
}
