import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { BusinessException } from '../common/errors/business.exception';
import { AdminJwtClaims } from './strategies/admin-jwt.strategy';

export interface AdminLoginInput {
  email: string;
  password: string;
}

export interface AdminLoginResult {
  token: string;
  tokenTtlSeconds: number;
  admin: AdminView;
}

export interface AdminView {
  id: string;
  email: string;
  nickname: string | null;
  role: 'root' | 'ops' | 'content';
}

/**
 * 运营后台认证服务。
 *
 * 防嗅探策略：邮箱不存在 / 密码错误 / 账号已禁用 在响应层**尽量统一**。
 *   - ADMIN_LOGIN_INVALID: 邮箱不存在 + 密码错误合并（一起抛）
 *   - ADMIN_DISABLED: 账号确实被禁用（有价值的单独错误，告知用户联系管理员）
 *
 * 即便如此，存在时间差旁路（邮箱不存在会跳过 bcrypt.compare，响应显著更快），
 * 用"bcrypt.compare 一个假 hash"来填平时间差。
 */
@Injectable()
export class AdminAuthService {
  private readonly logger = new Logger(AdminAuthService.name);

  // 假 hash：cost=10，对应一个任意密码的 bcrypt 结果。
  // 邮箱不存在时对它做一次 compare，消耗近似相同的 CPU 时间，消除时间差旁路。
  private readonly DUMMY_HASH =
    '$2b$10$CwTycUXWue0Thq9StjUM0uJ8.VvYa1jnyJF.f0sBYbwCnsCj1V.9K';

  constructor(
    private readonly db: PrismaService,
    private readonly jwt: JwtService,
    private readonly cfg: ConfigService,
  ) {}

  async login(input: AdminLoginInput): Promise<AdminLoginResult> {
    const email = input.email.trim().toLowerCase();

    // Prisma 侧表名假设为 admin_user（与 0001/0004 DDL 一致）
    // 若生成器用 camelCase，改成 this.db.adminUser
    const user = await (this.db as any).admin_user.findUnique({
      where: { email },
    });

    if (!user) {
      // 故意做一次 bcrypt.compare 消耗等量时间，再统一抛 INVALID
      await bcrypt.compare(input.password, this.DUMMY_HASH);
      throw new BusinessException('ADMIN_LOGIN_INVALID', { email });
    }

    const ok = await bcrypt.compare(input.password, user.password_hash);
    if (!ok) {
      throw new BusinessException('ADMIN_LOGIN_INVALID', { email });
    }

    if (user.status !== 'active') {
      throw new BusinessException('ADMIN_DISABLED', { email });
    }

    // 更新 last_login_at（失败不阻塞登录）
    (this.db as any).admin_user
      .update({
        where: { id: user.id },
        data: { last_login_at: new Date() },
      })
      .catch((err: unknown) => {
        this.logger.warn({ err }, 'update last_login_at failed (ignored)');
      });

    const ttl = this.cfg.getOrThrow<number>('adminJwt.ttlSeconds');
    const claims: AdminJwtClaims = {
      sub: String(user.id),
      email: user.email,
      role: user.role,
      aud: 'admin',
    };
    const token = this.jwt.sign(claims, {
      secret: this.cfg.getOrThrow<string>('adminJwt.secret'),
      expiresIn: ttl,
      audience: 'admin',
    });

    return {
      token,
      tokenTtlSeconds: ttl,
      admin: this.toView(user),
    };
  }

  async findById(adminId: string): Promise<AdminView> {
    const id = BigInt(adminId);
    const user = await (this.db as any).admin_user.findUnique({ where: { id } });
    if (!user || user.status !== 'active') {
      throw new BusinessException('ADMIN_DISABLED', { adminId });
    }
    return this.toView(user);
  }

  private toView(u: {
    id: bigint | number;
    email: string;
    nickname: string | null;
    role: string;
  }): AdminView {
    return {
      id: String(u.id),
      email: u.email,
      nickname: u.nickname,
      role: u.role as 'root' | 'ops' | 'content',
    };
  }
}
