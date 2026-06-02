import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * 显式 Guard，用在后台 controller 上：
 *   @UseGuards(AdminJwtAuthGuard)
 *   @Get('me')
 *   me(...) {}
 *
 * 注意：后台 controller 都要标 @Public()，跳过全局 JwtAuthGuard（家长端那条），
 * 然后再在 handler / controller 级别显式加 AdminJwtAuthGuard。这样两条链完全独立。
 */
@Injectable()
export class AdminJwtAuthGuard extends AuthGuard('admin-jwt') {}
