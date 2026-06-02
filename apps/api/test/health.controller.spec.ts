import { Test } from '@nestjs/testing';
import { HealthController } from '../src/health/health.controller';
import { PrismaService } from '../src/prisma/prisma.service';
import { RedisClient } from '../src/health/redis.client';

describe('HealthController', () => {
  let controller: HealthController;
  const prisma = { ping: jest.fn() } as unknown as jest.Mocked<PrismaService>;
  const redis = { ping: jest.fn() } as unknown as jest.Mocked<RedisClient>;

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: PrismaService, useValue: prisma },
        { provide: RedisClient, useValue: redis },
      ],
    }).compile();
    controller = moduleRef.get(HealthController);
  });

  it('returns ok=true when db and redis pong', async () => {
    (prisma.ping as jest.Mock).mockResolvedValueOnce('ok');
    (redis.ping as jest.Mock).mockResolvedValueOnce('ok');

    const res = await controller.check();
    expect(res.ok).toBe(true);
    expect(res.checks).toEqual({ db: 'ok', redis: 'ok' });
    expect(res.service).toBe('xxkc-api');
  });

  it('returns ok=false when redis fails', async () => {
    (prisma.ping as jest.Mock).mockResolvedValueOnce('ok');
    (redis.ping as jest.Mock).mockRejectedValueOnce(new Error('econnrefused'));

    const res = await controller.check();
    expect(res.ok).toBe(false);
    expect(res.checks).toEqual({ db: 'ok', redis: 'fail' });
  });

  it('returns ok=false when db fails', async () => {
    (prisma.ping as jest.Mock).mockRejectedValueOnce(new Error('db down'));
    (redis.ping as jest.Mock).mockResolvedValueOnce('ok');

    const res = await controller.check();
    expect(res.ok).toBe(false);
    expect(res.checks.db).toBe('fail');
  });
});
