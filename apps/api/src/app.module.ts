import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { configuration } from './config/configuration';
import { envSchema } from './config/validation.schema';
import { PrismaModule } from './prisma/prisma.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { ChildrenModule } from './children/children.module';
import { TextbooksModule } from './textbooks/textbooks.module';
import { UnitsModule } from './units/units.module';
import { KnowledgePointsModule } from './knowledge-points/knowledge-points.module';
import { AdminAuthModule } from './admin-auth/admin-auth.module';
import { AdminTextbooksModule } from './admin/textbooks/admin-textbooks.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [configuration],
      validationSchema: envSchema,
      validationOptions: { abortEarly: true },
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? 'info',
        transport:
          process.env.NODE_ENV !== 'production'
            ? {
                target: 'pino-pretty',
                options: { singleLine: true, translateTime: 'SYS:standard' },
              }
            : undefined,
        redact: ['req.headers.authorization', 'req.headers.cookie'],
        customProps: () => ({ service: 'xxkc-api' }),
      },
    }),
    PrismaModule,
    HealthModule,
    AuthModule,
    ChildrenModule,
    TextbooksModule,
    UnitsModule,
    KnowledgePointsModule,
    AdminAuthModule,
    AdminTextbooksModule,
  ],
  providers: [
    // 全局注册 JwtAuthGuard：所有路由默认要 token
    // 用 @Public() 装饰器豁免；/health /healthz 在 guard 内部硬编码放过
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule {}
