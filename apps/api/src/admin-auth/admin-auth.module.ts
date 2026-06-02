import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AdminAuthController } from './admin-auth.controller';
import { AdminAuthService } from './admin-auth.service';
import { AdminJwtStrategy } from './strategies/admin-jwt.strategy';

@Module({
  imports: [
    PassportModule,
    // 单独注册一份 JwtModule 实例：用独立的 ADMIN_JWT_SECRET / TTL
    // 签名时实际传了 options 覆盖，这里的 registerAsync 主要提供 JwtService DI 容器
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        secret: cfg.getOrThrow<string>('adminJwt.secret'),
        signOptions: {
          expiresIn: cfg.getOrThrow<number>('adminJwt.ttlSeconds'),
          audience: 'admin',
        },
      }),
    }),
  ],
  controllers: [AdminAuthController],
  providers: [AdminAuthService, AdminJwtStrategy],
  exports: [AdminAuthService],
})
export class AdminAuthModule {}
