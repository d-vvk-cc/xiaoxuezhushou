import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AdminAuthService } from '../src/admin-auth/admin-auth.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('AdminAuthService', () => {
  let service: AdminAuthService;
  let prismaLike: {
    admin_user: {
      findUnique: jest.Mock;
      update: jest.Mock;
    };
  };
  let jwtSign: jest.Mock;
  let cfg: { getOrThrow: jest.Mock };

  const PASSWORD = 'Joker2026!';
  // 预先计算好，避免每次跑测跑一次 bcrypt.hashSync 浪费 50ms
  let PASSWORD_HASH: string;

  beforeAll(() => {
    PASSWORD_HASH = bcrypt.hashSync(PASSWORD, 4); // test-only，低 cost 加速
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    prismaLike = {
      admin_user: {
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    jwtSign = jest.fn().mockReturnValue('fake-admin-jwt');
    cfg = {
      getOrThrow: jest.fn().mockImplementation((key: string) => {
        if (key === 'adminJwt.secret') return 'test-admin-secret-at-least-16-chars';
        if (key === 'adminJwt.ttlSeconds') return 28800;
        throw new Error(`unexpected cfg key ${key}`);
      }),
    };

    const m = await Test.createTestingModule({
      providers: [
        AdminAuthService,
        { provide: PrismaService, useValue: prismaLike },
        { provide: JwtService, useValue: { sign: jwtSign } },
        { provide: ConfigService, useValue: cfg },
      ],
    }).compile();
    service = m.get(AdminAuthService);
  });

  const activeUser = {
    id: 1n,
    email: 'joker@xxkc.dev',
    nickname: 'Joker',
    password_hash: '' as string,
    role: 'root' as const,
    status: 'active' as const,
  };

  it('登录成功：返回 token + admin view（id 为 string）', async () => {
    prismaLike.admin_user.findUnique.mockResolvedValue({
      ...activeUser,
      password_hash: PASSWORD_HASH,
    });

    const r = await service.login({ email: 'Joker@xxkc.dev', password: PASSWORD });
    expect(r.token).toBe('fake-admin-jwt');
    expect(r.tokenTtlSeconds).toBe(28800);
    expect(r.admin).toMatchObject({ id: '1', email: 'joker@xxkc.dev', role: 'root' });
    // 邮箱做了 lowercase 规范化后才查库
    expect(prismaLike.admin_user.findUnique).toHaveBeenCalledWith({ where: { email: 'joker@xxkc.dev' } });
    // jwt claims 里 aud=admin、sub 是 string
    const claims = jwtSign.mock.calls[0][0];
    expect(claims).toMatchObject({ sub: '1', email: 'joker@xxkc.dev', role: 'root', aud: 'admin' });
  });

  it('密码错误 → ADMIN_LOGIN_INVALID', async () => {
    prismaLike.admin_user.findUnique.mockResolvedValue({
      ...activeUser,
      password_hash: PASSWORD_HASH,
    });
    await expect(
      service.login({ email: 'joker@xxkc.dev', password: 'wrong-pwd' }),
    ).rejects.toMatchObject({ errorKey: 'ADMIN_LOGIN_INVALID' });
    expect(jwtSign).not.toHaveBeenCalled();
  });

  it('邮箱不存在 → 同样 ADMIN_LOGIN_INVALID（防嗅探，不暴露账号是否存在）', async () => {
    prismaLike.admin_user.findUnique.mockResolvedValue(null);
    await expect(
      service.login({ email: 'ghost@xxkc.dev', password: PASSWORD }),
    ).rejects.toMatchObject({ errorKey: 'ADMIN_LOGIN_INVALID' });
  });

  it('账号 disabled → ADMIN_DISABLED（这条可以明确，告诉用户联系管理员）', async () => {
    prismaLike.admin_user.findUnique.mockResolvedValue({
      ...activeUser,
      password_hash: PASSWORD_HASH,
      status: 'disabled',
    });
    await expect(
      service.login({ email: 'joker@xxkc.dev', password: PASSWORD }),
    ).rejects.toMatchObject({ errorKey: 'ADMIN_DISABLED' });
    expect(jwtSign).not.toHaveBeenCalled();
  });

  it('findById(me): 正常返回 view', async () => {
    prismaLike.admin_user.findUnique.mockResolvedValue(activeUser);
    const v = await service.findById('1');
    expect(v).toEqual({ id: '1', email: 'joker@xxkc.dev', nickname: 'Joker', role: 'root' });
    expect(prismaLike.admin_user.findUnique).toHaveBeenCalledWith({ where: { id: 1n } });
  });

  it('findById(me): 已禁用 → ADMIN_DISABLED（token 还有效但账号已停用的场景）', async () => {
    prismaLike.admin_user.findUnique.mockResolvedValue({ ...activeUser, status: 'disabled' });
    await expect(service.findById('1')).rejects.toMatchObject({ errorKey: 'ADMIN_DISABLED' });
  });
});
