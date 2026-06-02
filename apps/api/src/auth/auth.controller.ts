import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { AuthService, BindPhoneResult, WxLoginResult } from './auth.service';
import { WxLoginDto } from './dto/wx-login.dto';
import { SendSmsCodeDto } from './dto/send-sms-code.dto';
import { BindPhoneDto } from './dto/bind-phone.dto';
import { CurrentUser, CurrentUserPayload } from './decorators/current-user.decorator';
import { Public } from './decorators/public.decorator';
import { SmsCodeService } from './sms/sms-code.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly smsCode: SmsCodeService,
  ) {}

  /**
   * A1 · 微信登录
   *   MOCK_WX=true 时走沙箱，任意非空 code 都可换 token（code=fail-* 走负路径）
   */
  @Public()
  @Post('wx-login')
  async wxLogin(@Body() dto: WxLoginDto): Promise<WxLoginResult> {
    return this.auth.wxLogin(dto);
  }

  /**
   * A2-a · 发送手机验证码
   *   MOCK_SMS=true 时不真发，验证码在 server console 里看
   *   限频：同一手机号每小时 SMS_RATE_PER_HOUR 次（默认 5）
   */
  @Public()
  @HttpCode(200)
  @Post('send-sms-code')
  async sendSmsCode(@Body() dto: SendSmsCodeDto): Promise<{ ttlSeconds: number }> {
    return this.smsCode.sendCode(dto.phone);
  }

  /**
   * A2-b · 手机号绑定
   *   需登录（走 JwtAuthGuard），验码通过后更新 parent_user.phone 并重签 JWT
   */
  @Post('bind-phone')
  async bindPhone(
    @CurrentUser('parentId') parentId: string,
    @Body() dto: BindPhoneDto,
  ): Promise<BindPhoneResult> {
    return this.auth.bindPhone({ parentId, phone: dto.phone, code: dto.code });
  }

  /** 带 token 调这个，验证 JwtAuthGuard 通了 */
  @Get('me')
  me(@CurrentUser() user: CurrentUserPayload): CurrentUserPayload {
    return user;
  }
}
