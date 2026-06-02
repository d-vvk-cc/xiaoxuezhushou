import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface CurrentUserPayload {
  parentId: string;
  unionId: string;
  phone?: string | null;
}

/**
 * 从 JwtStrategy.validate() 返回值里挑字段注入到 controller。
 * 用法：
 *   @Get('me')
 *   me(@CurrentUser() u: CurrentUserPayload) { return u; }
 *   @Get('my-id')
 *   myId(@CurrentUser('parentId') id: string) { return { id }; }
 */
export const CurrentUser = createParamDecorator(
  (field: keyof CurrentUserPayload | undefined, ctx: ExecutionContext) => {
    const req = ctx.switchToHttp().getRequest<{ user?: CurrentUserPayload }>();
    const u = req.user;
    if (!u) return undefined;
    return field ? u[field] : u;
  },
);
