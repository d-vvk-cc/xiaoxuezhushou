import { SetMetadata } from '@nestjs/common';

export type AdminRole = 'root' | 'ops' | 'content';

export const ADMIN_ROLES_KEY = 'admin_roles';

/**
 * 在 handler 或 controller 上声明所需的最低权限集合。
 *   @AdminRoles('root')           // 只能 root
 *   @AdminRoles('root', 'ops')    // root 或 ops
 *
 * 用法前提：先挂 @UseGuards(AdminJwtAuthGuard, AdminRolesGuard)，
 * 没带此装饰器时 AdminRolesGuard 默认放行（= 只要登录即可）。
 *
 * 三个角色的语义（来自 0004_seed_admin.sql 约束）：
 *   - root    : 最高权限，能管理员工账户
 *   - ops     : 运营日常，教材/单元 CRUD、出题
 *   - content : 只读 + 内容编辑（知识点文案类）
 */
export const AdminRoles = (...roles: AdminRole[]) => SetMetadata(ADMIN_ROLES_KEY, roles);
