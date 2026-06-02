import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from '../src/auth/auth.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { WxMockClient, IWxClient } from '../src/auth/wx/wx.client';
import { WX_CLIENT } from '../src/auth/wx/wx.token';
import { BusinessException } from '../src/common/errors/business.exception';
import { SmsCodeService } from '../src/auth/sms/sms-code.service';

describe('AuthService · wxLogin', () => {
  let service: AuthService;
  let wx: jest.Mocked<IWxClient>;
  let jwt: { signAsync: jest.Mock };
  let prismaLike: {
    parent_user: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
  };
  let smsCode: { verifyCode: jest.Mock };

  beforeEach(async () => {
    jest.clearAllMocks();

    wx = { code2session: jest.fn() } as unknown as jest.Mocked<IWxClient>;
    jwt = { signAsync: jest.fn().mockResolvedValue('signed.jwt.token') };
    prismaLike = {
      parent_user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };
    smsCode = { verifyCode: jest.fn().mockResolvedValue(undefined) };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: WX_CLIENT, useValue: wx },
        { provide: PrismaService, useValue: prismaLike },
        { provide: JwtService, useValue: jwt },
        { provide: SmsCodeService, useValue: smsCode },
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: (key: string) => {
              if (key === 'jwt.ttlSeconds') return 2592000;
              throw new Error(`unexpected cfg key: ${key}`);
            },
          },
        },
      ],
    }).compile();
    service = moduleRef.get(AuthService);
  });

  it('创建新家长账号并签发 JWT', async () => {
    wx.code2session.mockResolvedValue({
      openId: 'o1',
      unionId: 'u1',
      sessionKey: 's1',
    });
    prismaLike.parent_user.findUnique.mockResolvedValue(null);
    prismaLike.parent_user.create.mockResolvedValue({
      id: 'p-1',
      union_id: 'u1',
      phone: null,
      nickname: 'Joker',
      avatar_url: 'http://x/a.png',
    });

    const res = await service.wxLogin({ code: 'whatever', nickname: 'Joker', avatarUrl: 'http://x/a.png' });

    expect(res.isNew).toBe(true);
    expect(res.token).toBe('signed.jwt.token');
    expect(res.tokenTtlSeconds).toBe(2592000);
    expect(res.parentUser).toMatchObject({ id: 'p-1', unionId: 'u1', phone: null, nickname: 'Joker' });

    expect(prismaLike.parent_user.create).toHaveBeenCalledTimes(1);
    expect(prismaLike.parent_user.update).not.toHaveBeenCalled();
    expect(jwt.signAsync).toHaveBeenCalledWith(
      expect.objectContaining({ sub: 'p-1', unionId: 'u1' }),
      expect.any(Object),
    );
  });

  it('老家长再次登录：不 create，保留已有昵称', async () => {
    wx.code2session.mockResolvedValue({ openId: 'o2', unionId: 'u2', sessionKey: 's2' });
    prismaLike.parent_user.findUnique.mockResolvedValue({
      id: 'p-2',
      union_id: 'u2',
      phone: '13800000002',
      nickname: 'OldName',
      avatar_url: null,
    });

    const res = await service.wxLogin({ code: 'code2' });

    expect(res.isNew).toBe(false);
    expect(res.parentUser.id).toBe('p-2');
    expect(res.parentUser.phone).toBe('13800000002');
    expect(prismaLike.parent_user.create).not.toHaveBeenCalled();
    expect(prismaLike.parent_user.update).not.toHaveBeenCalled();
  });

  it('老家长传了新昵称：走 update 增量改', async () => {
    wx.code2session.mockResolvedValue({ openId: 'o3', unionId: 'u3', sessionKey: 's3' });
    prismaLike.parent_user.findUnique.mockResolvedValue({
      id: 'p-3',
      union_id: 'u3',
      phone: null,
      nickname: 'Old',
      avatar_url: null,
    });
    prismaLike.parent_user.update.mockResolvedValue({
      id: 'p-3',
      union_id: 'u3',
      phone: null,
      nickname: 'New',
      avatar_url: 'http://x/b.png',
    });

    const res = await service.wxLogin({ code: 'code3', nickname: 'New', avatarUrl: 'http://x/b.png' });

    expect(prismaLike.parent_user.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'p-3' }, data: expect.objectContaining({ nickname: 'New' }) }),
    );
    expect(res.parentUser.nickname).toBe('New');
  });

  it('微信 code 无效：抛 WX_CODE_INVALID', async () => {
    wx.code2session.mockRejectedValue(new BusinessException('WX_CODE_INVALID'));
    await expect(service.wxLogin({ code: 'fail-x' })).rejects.toBeInstanceOf(BusinessException);
    expect(prismaLike.parent_user.findUnique).not.toHaveBeenCalled();
  });

  describe('bindPhone', () => {
    it('验码通过 + 手机号未占用：更新手机号并重签 JWT', async () => {
      prismaLike.parent_user.findFirst.mockResolvedValue(null);
      prismaLike.parent_user.update.mockResolvedValue({
        id: 'p-1',
        union_id: 'u1',
        phone: '13800138000',
        nickname: 'Joker',
        avatar_url: null,
      });

      const res = await service.bindPhone({
        parentId: 'p-1',
        phone: '13800138000',
        code: '123456',
      });

      expect(smsCode.verifyCode).toHaveBeenCalledWith('13800138000', '123456');
      expect(prismaLike.parent_user.findFirst).toHaveBeenCalledWith({
        where: { phone: '13800138000', NOT: { id: 'p-1' } },
        select: { id: true },
      });
      expect(prismaLike.parent_user.update).toHaveBeenCalledWith({
        where: { id: 'p-1' },
        data: { phone: '13800138000' },
        select: expect.any(Object),
      });
      expect(res.parentUser.phone).toBe('13800138000');
      expect(res.token).toBe('signed.jwt.token');
      expect(jwt.signAsync).toHaveBeenCalledWith(
        expect.objectContaining({ sub: 'p-1', phone: '13800138000' }),
        expect.any(Object),
      );
    });

    it('验码错：smsCode 抛出，不继续写库', async () => {
      smsCode.verifyCode.mockRejectedValueOnce(new BusinessException('PHONE_CODE_WRONG'));

      await expect(
        service.bindPhone({ parentId: 'p-1', phone: '13800138000', code: '999999' }),
      ).rejects.toBeInstanceOf(BusinessException);

      expect(prismaLike.parent_user.findFirst).not.toHaveBeenCalled();
      expect(prismaLike.parent_user.update).not.toHaveBeenCalled();
    });

    it('手机号被其他家长占用：抛 PHONE_ALREADY_BOUND', async () => {
      prismaLike.parent_user.findFirst.mockResolvedValue({ id: 'p-other' });

      await expect(
        service.bindPhone({ parentId: 'p-1', phone: '13800138000', code: '123456' }),
      ).rejects.toMatchObject({ errorKey: 'PHONE_ALREADY_BOUND' });

      expect(prismaLike.parent_user.update).not.toHaveBeenCalled();
    });
  });
});

describe('WxMockClient', () => {
  const client = new WxMockClient();

  it('同一 code → 同一 unionId（确定性）', async () => {
    const a = await client.code2session('abc123');
    const b = await client.code2session('abc123');
    expect(a.unionId).toBe(b.unionId);
    expect(a.unionId).toMatch(/^mock_unionid_/);
  });

  it('不同 code → 不同 unionId', async () => {
    const a = await client.code2session('abc');
    const b = await client.code2session('xyz');
    expect(a.unionId).not.toBe(b.unionId);
  });

  it('code 以 fail- 开头 → 抛 WX_CODE_INVALID', async () => {
    await expect(client.code2session('fail-1')).rejects.toBeInstanceOf(BusinessException);
  });

  it('空 code → 抛 WX_CODE_INVALID', async () => {
    await expect(client.code2session('')).rejects.toBeInstanceOf(BusinessException);
  });
});
