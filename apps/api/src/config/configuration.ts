/**
 * 集中加载 env → 类型化配置对象。
 * 使用方式：constructor(private readonly cfg: ConfigService) → cfg.get('jwt.secret', { infer: true })
 */
export const configuration = () => ({
  env: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.API_PORT ?? '3000', 10),
  globalPrefix: process.env.API_GLOBAL_PREFIX ?? 'api/v1',

  database: {
    url: process.env.DATABASE_URL,
  },

  redis: {
    url: process.env.REDIS_URL ?? 'redis://localhost:6379/0',
  },

  jwt: {
    secret: process.env.JWT_SECRET ?? 'dev-only-change-me',
    ttlSeconds: parseInt(process.env.JWT_TTL_SECONDS ?? '2592000', 10),
  },

  adminJwt: {
    // 独立 secret：admin 后台与家长端 JWT 完全隔离，即便家长端 JWT_SECRET 泄漏也不会影响后台
    // 默认值仅限 dev；生产必须通过 env 显式配置
    secret: process.env.ADMIN_JWT_SECRET ?? 'dev-only-admin-change-me',
    // 后台 session 短得多：默认 8 小时
    ttlSeconds: parseInt(process.env.ADMIN_JWT_TTL_SECONDS ?? '28800', 10),
  },

  wx: {
    mock: process.env.MOCK_WX === 'true',
    appId: process.env.WX_APPID ?? '',
    appSecret: process.env.WX_APPSECRET ?? '',
  },

  sms: {
    mock: process.env.MOCK_SMS === 'true',
    codeTtlSeconds: parseInt(process.env.SMS_CODE_TTL_SECONDS ?? '300', 10),
    ratePerHour: parseInt(process.env.SMS_RATE_PER_HOUR ?? '5', 10),
    aliyun: {
      akId: process.env.ALI_SMS_AK_ID ?? '',
      akSecret: process.env.ALI_SMS_AK_SECRET ?? '',
      signName: process.env.ALI_SMS_SIGN_NAME ?? '',
      templateLogin: process.env.ALI_SMS_TEMPLATE_LOGIN ?? '',
    },
  },

  log: {
    level: process.env.LOG_LEVEL ?? 'info',
  },

  biz: {
    maxChildProfiles: parseInt(process.env.MAX_CHILD_PROFILES ?? '5', 10),
  },
});

export type AppConfig = ReturnType<typeof configuration>;
