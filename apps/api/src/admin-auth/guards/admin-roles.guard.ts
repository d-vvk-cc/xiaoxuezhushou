import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { BusinessException } from '../../common/errors/business.exception';
import {
  ADMIN_ROLES_KEY,
  AdminRole,
} from '../decorators/admin-roles.decorator';
import { CurrentAdminPayload } from '../decorators/current-admin.decorator';

/**
 * 角色 Guard。顺序：AdminJwtAuthGuard → AdminRolesGuard。
 *
 * 逻辑：
 *   1. 读取 handler/controller 上的 @AdminRoles(...) 元数据
 *   2. 没标注 → 放行（只要登录即可访问）
 *   3. 标注了 → req.user.role 必须在允许列表里，否则抛 ADMIN_FORBIDDEN
 *
 * 注：root 不自动越级——谁想让 root 能干所有事，就在装饰器里显式写 'root'。
 * 这样"最小权限"原则落在显式声明上，不容易漏防。
 */
@Injectable()
export class AdminRolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<AdminRole[] | undefined>(
      ADMIN_ROLES_KEY,
      [ctx.getHandler(), ctx.getClass()],
    );
    if (!required || required.length === 0) return true;

    const req = ctx.switchToHttp().getRequest<{ user?: CurrentAdminPayload }>();
    const role = req.user?.role;

    if (!role || !required.includes(role)) {
      throw new BusinessException('ADMIN_FORBIDDEN', {
        need: required,
        actual: role ?? null,
      });
    }
    return true;
  }
}
