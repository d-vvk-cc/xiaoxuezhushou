import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisClient } from './redis.client';

interface HealthBody {
  ok: boolean;
  service: string;
  version: string;
  uptimeSec: number;
  checks: {
    db: 'ok' | 'fail';
    redis: 'ok' | 'fail';
  };
}

@Controller()
export class HealthController {
  private readonly version = process.env.npm_package_version ?? '0.0.1';

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisClient,
  ) {}

  /**
   * 两路径都暴露：
   *  - /health     人类可读，前端/运营后台用
   *  - /healthz    给 k8s liveness probe（未来 Phase 7）
   * 这两条路径在 main.ts 的 globalPrefix.exclude 里豁免了 /api/v1 前缀。
   */
  @Get('health')
  @Get('healthz')
  async check(): Promise<HealthBody> {
    const [db, redis] = await Promise.all([
      this.prisma.ping().catch(() => 'fail' as const),
      this.redis.ping().catch(() => 'fail' as const),
    ]);
    return {
      ok: db === 'ok' && redis === 'ok',
      service: 'xxkc-api',
      version: this.version,
      uptimeSec: Math.round(process.uptime()),
      checks: { db, redis },
    };
  }
}
