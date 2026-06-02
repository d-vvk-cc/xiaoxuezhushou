import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * 标记 controller / handler 为"匿名可访问"，跳过全局 JwtAuthGuard。
 * 用法：
 *   @Public()
 *   @Post('wx-login')
 *   async wxLogin(...) {}
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
