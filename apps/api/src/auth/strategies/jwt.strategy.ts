import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { CurrentUserPayload } from '../decorators/current-user.decorator';

export interface JwtClaims {
  sub: string;          // parent_user.id
  unionId: string;
  phone?: string | null;
  iat?: number;
  exp?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(cfg: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: cfg.getOrThrow<string>('jwt.secret'),
    });
  }

  /** 返回值会被 Nest 塞进 req.user。被 @CurrentUser() 读取。 */
  validate(payload: JwtClaims): CurrentUserPayload {
    return {
      parentId: payload.sub,
      unionId: payload.unionId,
      phone: payload.phone ?? null,
    };
  }
}
