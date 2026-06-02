import { Matches } from 'class-validator';

export class CreateBindingDto {
  /**
   * textbook.id — BIGINT，以数字字符串形式在 wire 上传递（对齐 TD-03 的 BigInt 契约）。
   *
   * 注：0001 DDL 的 child_textbook_binding 有 UNIQUE(child_id, subject)，所以
   * 一个孩子同一学科天然只能绑一本——不需要显式的 is_primary 标记。
   */
  @Matches(/^\d+$/, { message: 'textbookId 必须是整数字符串' })
  textbookId!: string;
}
