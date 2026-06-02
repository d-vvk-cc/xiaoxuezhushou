import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { AdminAuthService, AdminLoginResult, AdminView } from './admin-auth.service';
import { AdminLoginDto } from './dto/admin-login.dto';
import { AdminJwtAuthGuard } from './guards/admin-jwt-auth.guard';
import { CurrentAdmin, CurrentAdminPayload } from './decorators/current-admin.decorator';

/**
 * 运营后台认证接口。
 *
 * 路由前缀：/admin/auth/*（外层再叠全局 /api/v1/ → /api/v1/admin/auth/*）
 *
 * 所有 handler 都标了 @Public()：这是为了绕开**家长端** JwtAuthGuard（APP_GUARD）。
 * 然后在需要登录态的 handler 上显式 @UseGuards(AdminJwtAuthGuard) 走后台专用 strategy。
 */
@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly svc: AdminAuthService) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: AdminLoginDto): Promise<AdminLoginResult> {
    return this.svc.login(dto);
  }

  @Public()
  @UseGuards(AdminJwtAuthGuard)
  @Get('me')
  async me(@CurrentAdmin() admin: CurrentAdminPayload): Promise<AdminView> {
    return this.svc.findById(admin.adminId);
  }
}
