import { ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

/**
 * 全局注册的 JWT Guard：默认拦所有路由；标了 @Public() 或 /health* 的放过。
 * 在 AppModule 里 provide：
 *   { provide: APP_GUARD, useClass: JwtAuthGuard }
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  canActivate(ctx: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (isPublic) return true;

    // 健康检查路径豁免（handler 没标装饰器也能放过）
    const req = ctx.switchToHttp().getRequest<{ url: string }>();
    if (req.url === '/health' || req.url === '/healthz') return true;

    return super.canActivate(ctx);
  }
}
