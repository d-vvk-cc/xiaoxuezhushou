import { Module, Provider } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { WxMockClient, WxRealClient } from './wx/wx.client';
import { WX_CLIENT } from './wx/wx.token';
import { SmsAliyunClient, SmsMockClient } from './sms/sms.client';
import { SMS_CLIENT } from './sms/sms.token';
import { SmsCodeService } from './sms/sms-code.service';
import { HealthModule } from '../health/health.module';

/**
 * 按 env 切 WxClient 实现：MOCK_WX=true → 沙箱；否则 → 真实调用 weixin api
 */
const wxClientProvider: Provider = {
  provide: WX_CLIENT,
  inject: [ConfigService],
  useFactory: (cfg: ConfigService) => {
    const mock = cfg.get<boolean>('wx.mock');
    return mock ? new WxMockClient() : new WxRealClient(cfg);
  },
};

/**
 * 按 env 切 SmsClient：MOCK_SMS=true → 沙箱（只打日志）；否则 → 阿里云 dysmsapi
 */
const smsClientProvider: Provider = {
  provide: SMS_CLIENT,
  inject: [ConfigService],
  useFactory: (cfg: ConfigService) => {
    const mock = cfg.get<boolean>('sms.mock');
    return mock ? new SmsMockClient() : new SmsAliyunClient(cfg);
  },
};

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        secret: cfg.getOrThrow<string>('jwt.secret'),
        signOptions: { expiresIn: cfg.getOrThrow<number>('jwt.ttlSeconds') },
      }),
    }),
    // 复用 Health 模块暴露的 RedisClient（@Global 没用在 Health 上，显式 import）
    HealthModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, wxClientProvider, smsClientProvider, SmsCodeService],
  exports: [AuthService],
})
export class AuthModule {}
