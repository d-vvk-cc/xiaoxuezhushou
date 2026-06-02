import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { RedisClient } from './redis.client';

@Module({
  controllers: [HealthController],
  providers: [RedisClient],
  exports: [RedisClient],
})
export class HealthModule {}
