/**
 * 错误码对齐 Phase5 技术架构：
 * 1xxx 认证 / 2xxx 档案 / 3xxx 学习 / 4xxx 错题 / 5xxx 支付 / 9xxx 系统
 * 新增时追加本表，并在 ADR / Phase5 同步。
 */
export const ERROR_CODES = {
  // 1xxx 认证
  WX_CODE_INVALID: { code: 1001, http: 400, message: '微信 code 无效或已过期' },
  PHONE_CODE_WRONG: { code: 1002, http: 400, message: '短信验证码错误或已过期' },
  SMS_RATE_LIMITED: { code: 1003, http: 429, message: '短信发送过于频繁，请稍后再试' },
  PHONE_ALREADY_BOUND: { code: 1004, http: 409, message: '该手机号已绑定其他家长账号' },
  JWT_EXPIRED: { code: 1005, http: 401, message: '登录已过期，请重新登录' },
  UNAUTHORIZED: { code: 1006, http: 401, message: '未授权访问' },
  // 1xxx / 1_1xx 管理员（运营后台）
  ADMIN_LOGIN_INVALID: { code: 1101, http: 401, message: '邮箱或密码错误' },
  ADMIN_DISABLED: { code: 1102, http: 403, message: '账号已被禁用，请联系管理员' },
  ADMIN_FORBIDDEN: { code: 1103, http: 403, message: '管理员权限不足' },

  // 2xxx 档案
  CHILD_LIMIT_REACHED: { code: 2001, http: 409, message: '每个账号最多创建 5 个孩子档案' },
  CHILD_NOT_FOUND: { code: 2002, http: 404, message: '孩子档案不存在' },
  TEXTBOOK_BINDING_DUP: { code: 2003, http: 409, message: '该孩子已绑定同一教材' },
  TEXTBOOK_EDITION_DUP: { code: 2004, http: 409, message: '同一版本教材已存在（学科+版本+年级+学期+年份）' },
  TEXTBOOK_STATUS_INVALID: { code: 2005, http: 409, message: '教材状态流转非法' },

  // 3xxx 学习
  QUIZ_GENERATE_FAIL: { code: 3001, http: 502, message: 'AI 生成失败，已自动降级' },
  LLM_TIMEOUT: { code: 3002, http: 504, message: 'AI 响应超时' },
  LLM_SAFETY_BLOCK: { code: 3003, http: 451, message: '内容触发安全规则' },
  DAILY_QUOTA_EXHAUSTED: { code: 3004, http: 402, message: '今日免费额度已用完，请使用积分或明天再试' },

  // 4xxx 错题
  WRONG_ITEM_NOT_FOUND: { code: 4001, http: 404, message: '错题不存在' },

  // 5xxx 支付
  ORDER_NOT_FOUND: { code: 5001, http: 404, message: '订单不存在' },
  PAYMENT_PENDING: { code: 5002, http: 409, message: '该订单支付处理中，请稍候' },
  WXPAY_SIGNATURE_INVALID: { code: 5003, http: 400, message: '微信支付签名校验失败' },
  POINTS_INSUFFICIENT: { code: 5004, http: 402, message: '积分余额不足' },
  PARENT_VERIFY_REQUIRED: { code: 5005, http: 403, message: '大额支付需家长二次验证' },

  // 9xxx 系统
  VALIDATION_FAILED: { code: 9001, http: 400, message: '参数校验失败' },
  INTERNAL_ERROR: { code: 9000, http: 500, message: '服务内部错误' },
  NOT_FOUND: { code: 9404, http: 404, message: '资源不存在' },
  METHOD_NOT_ALLOWED: { code: 9405, http: 405, message: '方法不允许' },
} as const;

export type ErrorCodeKey = keyof typeof ERROR_CODES;
export type ErrorCodeEntry = (typeof ERROR_CODES)[ErrorCodeKey];
