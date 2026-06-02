import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SmsCodeService } from '../src/auth/sms/sms-code.service';
import { SMS_CLIENT } from '../src/auth/sms/sms.token';
import { ISmsClient } from '../src/auth/sms/sms.client';
import { RedisClient } from '../src/health/redis.client';
import { BusinessException } from '../src/common/errors/business.exception';

describe('SmsCodeService', () => {
  let service: SmsCodeService;
  let sms: jest.Mocked<ISmsClient>;
  let redisRaw: {
    incr: jest.Mock;
    expire: jest.Mock;
    set: jest.Mock;
    get: jest.Mock;
    del: jest.Mock;
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    sms = { sendLoginCode: jest.fn().mockResolvedValue(undefined) } as unknown as jest.Mocked<ISmsClient>;
    redisRaw = {
      incr: jest.fn(),
      expire: jest.fn(),
      set: jest.fn(),
      get: jest.fn(),
      del: jest.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        SmsCodeService,
        { provide: SMS_CLIENT, useValue: sms },
        { provide: RedisClient, useValue: { raw: redisRaw } as unknown as RedisClient },
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: (k: string) => {
              if (k === 'sms.ratePerHour') return 5;
              if (k === 'sms.codeTtlSeconds') return 300;
              throw new Error(`unexpected key ${k}`);
            },
          },
        },
      ],
    }).compile();
    service = moduleRef.get(SmsCodeService);
  });

  it('第一次发码：INCR→EXPIRE→SETEX→调 smsClient', async () => {
    redisRaw.incr.mockResolvedValue(1);
    redisRaw.expire.mockResolvedValue(1);
    redisRaw.set.mockResolvedValue('OK');

    const res = await service.sendCode('13800138000');

    expect(redisRaw.incr).toHaveBeenCalledWith('sms:rate:13800138000');
    expect(redisRaw.expire).toHaveBeenCalledWith('sms:rate:13800138000', 3600);
    expect(redisRaw.set).toHaveBeenCalledWith(
      'sms:code:13800138000',
      expect.stringMatching(/^\d{6}$/),
      'EX',
      300,
    );
    expect(sms.sendLoginCode).toHaveBeenCalledTimes(1);
    expect(res.ttlSeconds).toBe(300);
  });

  it('非第一次发码：不重置 TTL', async () => {
    redisRaw.incr.mockResolvedValue(2);
    redisRaw.set.mockResolvedValue('OK');

    await service.sendCode('13800138000');
    expect(redisRaw.expire).not.toHaveBeenCalled();
  });

  it('超过 ratePerHour：抛 SMS_RATE_LIMITED 且不调 smsClient', async () => {
    redisRaw.incr.mockResolvedValue(6);

    await expect(service.sendCode('13800138000')).rejects.toBeInstanceOf(BusinessException);
    expect(sms.sendLoginCode).not.toHaveBeenCalled();
    expect(redisRaw.set).not.toHaveBeenCalled();
  });

  it('verifyCode 成功：DEL 删掉 key', async () => {
    redisRaw.get.mockResolvedValue('123456');
    redisRaw.del.mockResolvedValue(1);

    await expect(service.verifyCode('13800138000', '123456')).resolves.toBeUndefined();
    expect(redisRaw.del).toHaveBeenCalledWith('sms:code:13800138000');
  });

  it('verifyCode 失败：抛 PHONE_CODE_WRONG', async () => {
    redisRaw.get.mockResolvedValue('000000');
    await expect(service.verifyCode('13800138000', '123456')).rejects.toBeInstanceOf(BusinessException);
    expect(redisRaw.del).not.toHaveBeenCalled();
  });

  it('verifyCode 过期（key 不存在）：抛 PHONE_CODE_WRONG', async () => {
    redisRaw.get.mockResolvedValue(null);
    await expect(service.verifyCode('13800138000', '123456')).rejects.toBeInstanceOf(BusinessException);
  });
});
