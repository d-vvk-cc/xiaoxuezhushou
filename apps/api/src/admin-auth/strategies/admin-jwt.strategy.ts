import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { CurrentAdminPayload } from '../decorators/current-admin.decorator';

export interface AdminJwtClaims {
  sub: string;                  // admin_user.id
  email: string;
  role: 'root' | 'ops' | 'content';
  aud: 'admin';                 // 固定 audience，防止家长端 token 被混用
  iat?: number;
  exp?: number;
}

/**
 * 独立策略：名字叫 'admin-jwt'，使用独立的 ADMIN_JWT_SECRET。
 * 家长端那条 strategy 名字是默认的 'jwt'，两者隔离。
 *
 * 关键：audience 校验设为 'admin'，即使有人拿家长端 token 调后台接口，
 * passport-jwt 会直接 401，不会走进 validate()。
 */
@Injectable()
export class AdminJwtStrategy extends PassportStrategy(Strategy, 'admin-jwt') {
  constructor(cfg: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: cfg.getOrThrow<string>('adminJwt.secret'),
      audience: 'admin',
    });
  }

  validate(payload: AdminJwtClaims): CurrentAdminPayload {
    return {
      adminId: payload.sub,
      email: payload.email,
      role: payload.role,
    };
  }
}
