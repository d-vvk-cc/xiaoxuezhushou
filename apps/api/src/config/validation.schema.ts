import * as Joi from 'joi';

/**
 * 启动时校验 env —— 缺失或畸形变量，进程直接退出，避免线上才发现。
 */
export const envSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'staging', 'production').default('development'),
  API_PORT: Joi.number().port().default(3000),
  API_GLOBAL_PREFIX: Joi.string().default('api/v1'),

  DATABASE_URL: Joi.string().uri({ scheme: ['postgresql', 'postgres'] }).required(),
  REDIS_URL: Joi.string().uri({ scheme: ['redis', 'rediss'] }).default('redis://localhost:6379/0'),

  JWT_SECRET: Joi.string().min(16).required(),
  JWT_TTL_SECONDS: Joi.number().integer().min(3600).default(2592000),

  ADMIN_JWT_SECRET: Joi.string().min(16).required(),
  ADMIN_JWT_TTL_SECONDS: Joi.number().integer().min(900).max(86400).default(28800),

  MOCK_WX: Joi.boolean().truthy('true').falsy('false').default(false),
  WX_APPID: Joi.when('MOCK_WX', { is: false, then: Joi.string().required(), otherwise: Joi.string().allow('') }),
  WX_APPSECRET: Joi.when('MOCK_WX', { is: false, then: Joi.string().required(), otherwise: Joi.string().allow('') }),

  MOCK_SMS: Joi.boolean().truthy('true').falsy('false').default(true),
  SMS_CODE_TTL_SECONDS: Joi.number().integer().min(60).max(900).default(300),
  SMS_RATE_PER_HOUR: Joi.number().integer().min(1).max(20).default(5),
  ALI_SMS_AK_ID: Joi.when('MOCK_SMS', { is: false, then: Joi.string().required(), otherwise: Joi.string().allow('') }),
  ALI_SMS_AK_SECRET: Joi.when('MOCK_SMS', { is: false, then: Joi.string().required(), otherwise: Joi.string().allow('') }),
  ALI_SMS_SIGN_NAME: Joi.when('MOCK_SMS', { is: false, then: Joi.string().required(), otherwise: Joi.string().allow('') }),
  ALI_SMS_TEMPLATE_LOGIN: Joi.when('MOCK_SMS', { is: false, then: Joi.string().required(), otherwise: Joi.string().allow('') }),

  LOG_LEVEL: Joi.string().valid('fatal', 'error', 'warn', 'info', 'debug', 'trace').default('info'),

  MAX_CHILD_PROFILES: Joi.number().integer().min(1).max(20).default(5),
});
