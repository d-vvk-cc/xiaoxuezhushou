import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AdminRolesGuard } from '../src/admin-auth/guards/admin-roles.guard';
import {
  ADMIN_ROLES_KEY,
  AdminRole,
} from '../src/admin-auth/decorators/admin-roles.decorator';

/**
 * 对 AdminRolesGuard 直接单测，不跑完整 HTTP 链路。
 * Reflector 用真实实现 + mock metadata；ExecutionContext 只需要 getHandler/getClass/switchToHttp。
 */
function mkCtx(user: { role: AdminRole } | undefined): ExecutionContext {
  return {
    getHandler: () => 'handler',
    getClass: () => 'controller',
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

describe('AdminRolesGuard', () => {
  let reflector: Reflector;
  let guard: AdminRolesGuard;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new AdminRolesGuard(reflector);
  });

  it('没有 @AdminRoles 元数据 → 放行', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    expect(guard.canActivate(mkCtx({ role: 'content' }))).toBe(true);
  });

  it('空数组 → 等价于未标注，放行', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([] as AdminRole[]);
    expect(guard.canActivate(mkCtx({ role: 'ops' }))).toBe(true);
  });

  it('role 命中允许集合 → 放行', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['root', 'ops']);
    expect(guard.canActivate(mkCtx({ role: 'ops' }))).toBe(true);
  });

  it('role 不在允许集合 → ADMIN_FORBIDDEN', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['root']);
    expect(() => guard.canActivate(mkCtx({ role: 'content' }))).toThrow(
      expect.objectContaining({ errorKey: 'ADMIN_FORBIDDEN' }),
    );
  });

  it('req.user 缺失 → ADMIN_FORBIDDEN（配合 AdminJwtAuthGuard 是保险兜底）', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['root']);
    expect(() => guard.canActivate(mkCtx(undefined))).toThrow(
      expect.objectContaining({ errorKey: 'ADMIN_FORBIDDEN' }),
    );
  });

  it('reflector 的 key 是 ADMIN_ROLES_KEY，不要漂移', () => {
    const spy = jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    guard.canActivate(mkCtx({ role: 'root' }));
    expect(spy).toHaveBeenCalledWith(ADMIN_ROLES_KEY, expect.any(Array));
  });
});
