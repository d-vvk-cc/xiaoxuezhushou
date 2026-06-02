import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface CurrentAdminPayload {
  adminId: string;
  email: string;
  role: 'root' | 'ops' | 'content';
}

/**
 * 从 AdminJwtStrategy.validate() 返回值里挑字段注入到 controller。
 * 用法：
 *   @Get('me')
 *   me(@CurrentAdmin() a: CurrentAdminPayload) { return a; }
 */
export const CurrentAdmin = createParamDecorator(
  (field: keyof CurrentAdminPayload | undefined, ctx: ExecutionContext) => {
    const req = ctx.switchToHttp().getRequest<{ user?: CurrentAdminPayload }>();
    const u = req.user;
    if (!u) return undefined;
    return field ? u[field] : u;
  },
);
