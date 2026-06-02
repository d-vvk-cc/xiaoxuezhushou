// IMPORTANT: BigInt 全局补丁必须最先加载，确保所有后续模块（拦截器/Prisma 返回值）
// 走 JSON.stringify 时 bigint 会自动 toString，而不是抛 TypeError。
import './common/bigint-patch';

import { ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  // 结构化日志（pino）替代默认 logger
  app.useLogger(app.get(Logger));

  // 全局路径前缀：/api/v1/...
  const globalPrefix = process.env.API_GLOBAL_PREFIX ?? 'api/v1';
  app.setGlobalPrefix(globalPrefix, { exclude: ['health', 'healthz'] });

  // 全局入参校验 + 反序列化保护
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // 统一返回体 + 统一异常
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter(app.get(Logger)));

  // CORS：MVP 阶段先全开，上线前按白名单收窄
  app.enableCors({ origin: true, credentials: true });

  // 优雅退出：容器收到 SIGTERM 时先停流量再退出
  app.enableShutdownHooks();

  const port = Number(process.env.API_PORT ?? 3000);
  await app.listen(port, '0.0.0.0');
  // eslint-disable-next-line no-console
  console.log(`🚀  xxkc-api listening on :${port}  prefix=/${globalPrefix}`);
}

void bootstrap();
