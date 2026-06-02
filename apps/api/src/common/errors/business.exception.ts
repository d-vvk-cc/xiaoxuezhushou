import { HttpException } from '@nestjs/common';
import { ERROR_CODES, ErrorCodeKey } from './error-codes';

/**
 * 业务侧统一抛这个：throw new BusinessException('CHILD_LIMIT_REACHED', { parentId })
 * 交由 AllExceptionsFilter 映射为统一响应体。
 */
export class BusinessException extends HttpException {
  public readonly code: number;
  public readonly errorKey: ErrorCodeKey;
  public readonly meta?: Record<string, unknown>;

  constructor(key: ErrorCodeKey, meta?: Record<string, unknown>, overrideMessage?: string) {
    const entry = ERROR_CODES[key];
    super(overrideMessage ?? entry.message, entry.http);
    this.code = entry.code;
    this.errorKey = key;
    this.meta = meta;
  }
}
