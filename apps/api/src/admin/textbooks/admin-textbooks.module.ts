import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { AdminTextbooksController } from './admin-textbooks.controller';
import { AdminTextbooksService } from './admin-textbooks.service';

/**
 * 运营后台教材域模块。
 * PassportModule 是为 AdminJwtAuthGuard 提供底座，
 * AdminJwtStrategy 由 AdminAuthModule 注册为 provider，全局可见。
 */
@Module({
  imports: [PassportModule],
  controllers: [AdminTextbooksController],
  providers: [AdminTextbooksService],
})
export class AdminTextbooksModule {}
