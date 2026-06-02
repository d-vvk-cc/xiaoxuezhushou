import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisClient } from '../../health/redis.client';
import { BusinessException } from '../../common/errors/business.exception';
import { ISmsClient } from './sms.client';
import { SMS_CLIENT } from './sms.token';

/**
 * 验证码与限频。
 *
 * Redis key 约定：
 *   sms:code:<phone>   6 位 code         TTL = SMS_CODE_TTL_SECONDS（默认 300s）
 *   sms:rate:<phone>   本小时已发次数     TTL = 3600s
 *
 * 限频策略：同一手机号每小时 SMS_RATE_PER_HOUR 次（默认 5），超限抛 SMS_RATE_LIMITED。
 * 验码成功后立刻 DEL sms:code:* 防止重放。
 */
@Injectable()
export class SmsCodeService {
  private readonly log = new Logger(SmsCodeService.name);

  constructor(
    @Inject(SMS_CLIENT) private readonly sms: ISmsClient,
    private readonly redis: RedisClient,
    private readonly cfg: ConfigService,
  ) {}

  private codeKey(phone: string): string {
    return `sms:code:${phone}`;
  }

  private rateKey(phone: string): string {
    return `sms:rate:${phone}`;
  }

  /** 生成 6 位数字验证码（高位可为 0） */
  private generateCode(): string {
    const n = Math.floor(Math.random() * 1_000_000);
    return n.toString().padStart(6, '0');
  }

  async sendCode(phone: string): Promise<{ ttlSeconds: number }> {
    const rateKey = this.rateKey(phone);
    const maxPerHour = this.cfg.getOrThrow<number>('sms.ratePerHour');
    const codeTtl = this.cfg.getOrThrow<number>('sms.codeTtlSeconds');

    // INCR 之后才设 TTL —— 只在 count==1 时设，避免每次调用都重置窗口
    const count = await this.redis.raw.incr(rateKey);
    if (count === 1) {
      await this.redis.raw.expire(rateKey, 3600);
    }
    if (count > maxPerHour) {
      this.log.warn(`sms rate limited phone=${phone} count=${count}`);
      throw new BusinessException('SMS_RATE_LIMITED', { phone, count });
    }

    const code = this.generateCode();
    await this.redis.raw.set(this.codeKey(phone), code, 'EX', codeTtl);

    await this.sms.sendLoginCode(phone, code);

    return { ttlSeconds: codeTtl };
  }

  /** 校验成功返回 void；失败抛 PHONE_CODE_WRONG。成功后验码失效。 */
  async verifyCode(phone: string, code: string): Promise<void> {
    const key = this.codeKey(phone);
    const stored = await this.redis.raw.get(key);
    if (!stored || stored !== code) {
      throw new BusinessException('PHONE_CODE_WRONG', { phone });
    }
    await this.redis.raw.del(key);
  }
}
