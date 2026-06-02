import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { IWxClient, WxSessionResult } from './wx/wx.client';
import { WX_CLIENT } from './wx/wx.token';
import { JwtClaims } from './strategies/jwt.strategy';
import { SmsCodeService } from './sms/sms-code.service';
import { BusinessException } from '../common/errors/business.exception';

export interface WxLoginInput {
  code: string;
  nickname?: string;
  avatarUrl?: string;
}

export interface WxLoginResult {
  token: string;
  tokenTtlSeconds: number;
  isNew: boolean;
  parentUser: ParentUserView;
}

export interface BindPhoneInput {
  parentId: string;
  phone: string;
  code: string;
}

export interface BindPhoneResult {
  token: string;          // 重签的新 token，claim.phone 已更新
  tokenTtlSeconds: number;
  parentUser: ParentUserView;
}

export interface ParentUserView {
  id: string;
  unionId: string;
  phone: string | null;
  nickname: string | null;
  avatarUrl: string | null;
}

/**
 * 认证服务。
 *
 * 注：这里假设 prisma:pull 后 parent_user 表在 Prisma Client 上暴露为 `prisma.parent_user`。
 * 若你的生成器命名策略不同（例如 camelCase → `parentUser`），只需替换所有 `db.parent_user` 调用。
 */
@Injectable()
export class AuthService {
  private readonly log = new Logger(AuthService.name);

  constructor(
    @Inject(WX_CLIENT) private readonly wx: IWxClient,
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly cfg: ConfigService,
    private readonly smsCode: SmsCodeService,
  ) {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private get db(): any {
    // 桥接到 Prisma Client（pull 之前避免 ts 报错）
    return this.prisma as unknown as {
      parent_user: {
        findUnique: Function;
        findFirst: Function;
        create: Function;
        update: Function;
      };
    };
  }

  private toView(row: {
    id: string;
    union_id: string;
    phone: string | null;
    nickname: string | null;
    avatar_url: string | null;
  }): ParentUserView {
    return {
      id: row.id,
      unionId: row.union_id,
      phone: row.phone,
      nickname: row.nickname,
      avatarUrl: row.avatar_url,
    };
  }

  private async signToken(parent: { id: string; union_id: string; phone: string | null }): Promise<{ token: string; ttl: number }> {
    const claims: JwtClaims = { sub: parent.id, unionId: parent.union_id, phone: parent.phone };
    const ttl = this.cfg.getOrThrow<number>('jwt.ttlSeconds');
    const token = await this.jwt.signAsync(claims, { expiresIn: ttl });
    return { token, ttl };
  }

  async wxLogin(input: WxLoginInput): Promise<WxLoginResult> {
    const session: WxSessionResult = await this.wx.code2session(input.code);

    const existing = await this.db.parent_user.findUnique({
      where: { union_id: session.unionId },
      select: { id: true, union_id: true, phone: true, nickname: true, avatar_url: true },
    });

    let parent: {
      id: string; union_id: string; phone: string | null; nickname: string | null; avatar_url: string | null;
    };
    let isNew = false;

    if (!existing) {
      parent = await this.db.parent_user.create({
        data: {
          union_id: session.unionId,
          nickname: input.nickname ?? null,
          avatar_url: input.avatarUrl ?? null,
          status: 'active',
        },
        select: { id: true, union_id: true, phone: true, nickname: true, avatar_url: true },
      });
      isNew = true;
      this.log.log(`[auth] new parent_user ${parent.id} unionId=${session.unionId}`);
    } else if (input.nickname || input.avatarUrl) {
      parent = await this.db.parent_user.update({
        where: { id: existing.id },
        data: {
          nickname: input.nickname ?? existing.nickname,
          avatar_url: input.avatarUrl ?? existing.avatar_url,
        },
        select: { id: true, union_id: true, phone: true, nickname: true, avatar_url: true },
      });
    } else {
      parent = existing;
    }

    const { token, ttl } = await this.signToken(parent);
    return { token, tokenTtlSeconds: ttl, isNew, parentUser: this.toView(parent) };
  }

  /**
   * A2 · 手机号绑定
   * 流程：验码 → 检查手机号未被其他家长占用 → 更新 parent_user.phone → 重签 JWT（新 phone claim）
   *
   * 异常：
   *  - PHONE_CODE_WRONG     验码失败或过期
   *  - PHONE_ALREADY_BOUND  同一手机号绑过别的家长
   *  - CHILD_NOT_FOUND      该 parentId 不存在（理论上鉴权已拦住，兜底）
   */
  async bindPhone(input: BindPhoneInput): Promise<BindPhoneResult> {
    // 1. 验码
    await this.smsCode.verifyCode(input.phone, input.code);

    // 2. 检查手机号唯一性（排除自己）
    const clash = await this.db.parent_user.findFirst({
      where: { phone: input.phone, NOT: { id: input.parentId } },
      select: { id: true },
    });
    if (clash) {
      throw new BusinessException('PHONE_ALREADY_BOUND', { phone: input.phone });
    }

    // 3. 更新
    const updated = await this.db.parent_user.update({
      where: { id: input.parentId },
      data: { phone: input.phone },
      select: { id: true, union_id: true, phone: true, nickname: true, avatar_url: true },
    });

    // 4. 重签 JWT（phone claim 需要刷新）
    const { token, ttl } = await this.signToken(updated);
    this.log.log(`[auth] phone bound parentId=${input.parentId}`);
    return { token, tokenTtlSeconds: ttl, parentUser: this.toView(updated) };
  }
}
