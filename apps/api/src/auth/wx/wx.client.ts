import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { request } from 'undici';
import { BusinessException } from '../../common/errors/business.exception';
import * as crypto from 'crypto';

export interface WxSessionResult {
  openId: string;
  /** 同一开放平台下的用户唯一标识 —— 我们按 unionId 定位用户（ADR-005） */
  unionId: string;
  /** wx 返回的 session_key；目前仅内部审计，不下发给客户端 */
  sessionKey: string;
}

export interface IWxClient {
  code2session(code: string): Promise<WxSessionResult>;
}

/**
 * 沙箱实现：
 *   - 根据 code 做确定性哈希，保证同 code 多次调用得到同一 openid/unionid，便于端到端测试
 *   - code 以 "fail-" 开头会主动抛 WX_CODE_INVALID，用于负路径演练
 */
@Injectable()
export class WxMockClient implements IWxClient {
  private readonly log = new Logger(WxMockClient.name);

  async code2session(code: string): Promise<WxSessionResult> {
    if (!code || code.startsWith('fail-')) {
      throw new BusinessException('WX_CODE_INVALID', { code, mode: 'mock' });
    }
    const hash = crypto.createHash('sha256').update(code).digest('hex').slice(0, 24);
    const result: WxSessionResult = {
      openId: `mock_openid_${hash}`,
      unionId: `mock_unionid_${hash}`,
      sessionKey: `mock_sess_${hash}`,
    };
    this.log.debug(`[MOCK] code=${code} → unionId=${result.unionId}`);
    return result;
  }
}

interface WxApiResponse {
  openid?: string;
  unionid?: string;
  session_key?: string;
  errcode?: number;
  errmsg?: string;
}

@Injectable()
export class WxRealClient implements IWxClient {
  private readonly log = new Logger(WxRealClient.name);
  private readonly appId: string;
  private readonly appSecret: string;

  constructor(cfg: ConfigService) {
    this.appId = cfg.getOrThrow<string>('wx.appId');
    this.appSecret = cfg.getOrThrow<string>('wx.appSecret');
  }

  async code2session(code: string): Promise<WxSessionResult> {
    const url =
      'https://api.weixin.qq.com/sns/jscode2session' +
      `?appid=${encodeURIComponent(this.appId)}` +
      `&secret=${encodeURIComponent(this.appSecret)}` +
      `&js_code=${encodeURIComponent(code)}` +
      '&grant_type=authorization_code';

    let body: WxApiResponse;
    try {
      const resp = await request(url, { method: 'GET', headersTimeout: 5000, bodyTimeout: 5000 });
      body = (await resp.body.json()) as WxApiResponse;
    } catch (err) {
      this.log.error({ err }, 'wx code2session network error');
      throw new BusinessException('WX_CODE_INVALID', { reason: 'network' });
    }

    if (body.errcode && body.errcode !== 0) {
      this.log.warn({ body }, 'wx code2session returned errcode');
      throw new BusinessException('WX_CODE_INVALID', { errcode: body.errcode, errmsg: body.errmsg });
    }

    if (!body.openid) {
      throw new BusinessException('WX_CODE_INVALID', { reason: 'missing_openid' });
    }

    // unionId 仅当小程序已绑定到开放平台账号下才会返回；兜底用 openId，后续补 union_id 为 NOT NULL 的逻辑见 auth.service
    return {
      openId: body.openid,
      unionId: body.unionid ?? body.openid,
      sessionKey: body.session_key ?? '',
    };
  }
}
