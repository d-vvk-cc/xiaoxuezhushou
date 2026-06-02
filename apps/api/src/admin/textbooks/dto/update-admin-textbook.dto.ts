import { IsOptional, IsString } from 'class-validator';

/**
 * PATCH /admin/textbooks/:id
 *
 * 目前 MVP 只允许改封面 URL。
 *   - 改 subject/publisher/grade/term/version_year 会破坏唯一键 + 历史绑定，
 *     一律禁止。要换版本请新建一本 draft，绑定迁移由 Sprint 3+ 单独设计。
 *   - status 不通过 PATCH 改，只能通过 publish/retire endpoint 走状态机。
 */
export class UpdateAdminTextbookDto {
  @IsOptional()
  @IsString()
  coverUrl?: string;
}
