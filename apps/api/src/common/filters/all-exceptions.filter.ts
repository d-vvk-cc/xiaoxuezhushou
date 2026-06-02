import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Logger } from 'nestjs-pino';
import { BusinessException } from '../errors/business.exception';
import { ERROR_CODES } from '../errors/error-codes';

interface ErrorBody {
  ok: false;
  code: number;
  errorKey: string;
  message: string;
  meta?: Record<string, unknown>;
  requestId?: string;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let body: ErrorBody = {
      ok: false,
      code: ERROR_CODES.INTERNAL_ERROR.code,
      errorKey: 'INTERNAL_ERROR',
      message: ERROR_CODES.INTERNAL_ERROR.message,
    };

    if (exception instanceof BusinessException) {
      status = exception.getStatus();
      body = {
        ok: false,
        code: exception.code,
        errorKey: exception.errorKey,
        message: exception.message,
        meta: exception.meta,
      };
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const resp = exception.getResponse();
      const msg =
        typeof resp === 'string'
          ? resp
          : (resp as { message?: string | string[] }).message;
      const flattened = Array.isArray(msg) ? msg.join('; ') : msg ?? exception.message;

      // 常见 HTTP 异常映射到业务错误码空间
      const map = {
        [HttpStatus.BAD_REQUEST]: ERROR_CODES.VALIDATION_FAILED,
        [HttpStatus.UNAUTHORIZED]: ERROR_CODES.UNAUTHORIZED,
        [HttpStatus.NOT_FOUND]: ERROR_CODES.NOT_FOUND,
        [HttpStatus.METHOD_NOT_ALLOWED]: ERROR_CODES.METHOD_NOT_ALLOWED,
      }[status] ?? ERROR_CODES.INTERNAL_ERROR;

      body = {
        ok: false,
        code: map.code,
        errorKey: Object.entries(ERROR_CODES).find(([, v]) => v.code === map.code)?.[0] ?? 'INTERNAL_ERROR',
        message: flattened,
      };
    } else if (exception instanceof Error) {
      this.logger.error({ err: exception, path: req.url }, '[UnhandledError]');
    }

    body.requestId = (req.headers['x-request-id'] as string) ?? undefined;

    if (status >= 500) {
      this.logger.error({ status, path: req.url, body, err: exception }, '5xx');
    } else {
      this.logger.warn({ status, path: req.url, body }, '4xx');
    }

    res.status(status).json(body);
  }
}
