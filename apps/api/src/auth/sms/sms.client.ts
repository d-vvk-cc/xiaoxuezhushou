import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BusinessException } from '../../common/errors/business.exception';

export interface ISmsClient {
  sendLoginCode(phone: string, code: string): Promise<void>;
}

/**
 * 沙箱实现：只打日志，不调任何外部服务。
 * 开发 / E2E / CI 默认用这条。
 * 配合 sms-code.service 的 Redis 存储，登录流程完全可本地跑通（"验证码多少"在日志里看）。
 */
@Injectable()
export class SmsMockClient implements ISmsClient {
  private readonly log = new Logger(SmsMockClient.name);

  async sendLoginCode(phone: string, code: string): Promise<void> {
    this.log.log(`[MOCK-SMS] → ${phone}  code=${code}（登录验证码，5 分钟内有效）`);
  }
}

/**
 * 阿里云 dysmsapi 实现。
 * 依赖：@alicloud/dysmsapi20170525 + @alicloud/openapi-client + @alicloud/tea-util
 * 模板示例："您的登录验证码是 ${code}，5 分钟内有效。"
 *
 * 初始化在 first-use 时惰性加载 SDK，确保 MOCK 模式下无需装这几个包也能启动。
 */
@Injectable()
export class SmsAliyunClient implements ISmsClient {
  private readonly log = new Logger(SmsAliyunClient.name);
  private readonly akId: string;
  private readonly akSecret: string;
  private readonly signName: string;
  private readonly templateCode: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private sdk?: any;

  constructor(cfg: ConfigService) {
    this.akId = cfg.getOrThrow<string>('sms.aliyun.akId');
    this.akSecret = cfg.getOrThrow<string>('sms.aliyun.akSecret');
    this.signName = cfg.getOrThrow<string>('sms.aliyun.signName');
    this.templateCode = cfg.getOrThrow<string>('sms.aliyun.templateLogin');
  }

  private async getClient(): Promise<unknown> {
    if (this.sdk) return this.sdk;
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    const Dysmsapi = require('@alicloud/dysmsapi20170525').default;
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    const OpenApi = require('@alicloud/openapi-client');
    const config = new OpenApi.Config({
      accessKeyId: this.akId,
      accessKeySecret: this.akSecret,
    });
    config.endpoint = 'dysmsapi.aliyuncs.com';
    this.sdk = new Dysmsapi(config);
    return this.sdk;
  }

  async sendLoginCode(phone: string, code: string): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    const { SendSmsRequest } = require('@alicloud/dysmsapi20170525');
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-var-requires
    const Util = require('@alicloud/tea-util');

    const client = await this.getClient();
    const req = new SendSmsRequest({
      phoneNumbers: phone,
      signName: this.signName,
      templateCode: this.templateCode,
      templateParam: JSON.stringify({ code }),
    });
    const runtime = new Util.RuntimeOptions({ readTimeout: 5000, connectTimeout: 3000 });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const resp: any = await (client as any).sendSmsWithOptions(req, runtime);
    const code_ = resp?.body?.code;
    if (code_ !== 'OK') {
      this.log.warn({ resp: resp?.body }, 'aliyun sms non-OK');
      throw new BusinessException('SMS_RATE_LIMITED', {
        aliCode: code_,
        aliMessage: resp?.body?.message,
      });
    }
  }
}
