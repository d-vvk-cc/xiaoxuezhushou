import { Test } from '@nestjs/testing';
import { KnowledgePointsService } from '../src/knowledge-points/knowledge-points.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('KnowledgePointsService', () => {
  let service: KnowledgePointsService;
  let prismaLike: {
    knowledge_point: { findMany: jest.Mock };
    node_knowledge: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prismaLike = {
      knowledge_point: { findMany: jest.fn() },
      node_knowledge: { findMany: jest.fn() },
    };
    const m = await Test.createTestingModule({
      providers: [KnowledgePointsService, { provide: PrismaService, useValue: prismaLike }],
    }).compile();
    service = m.get(KnowledgePointsService);
  });

  it('listByUnit：join 两次 → 按 code 升序返回 kp', async () => {
    prismaLike.node_knowledge.findMany.mockResolvedValue([
      { kp_id: 10n },
      { kp_id: 20n },
    ]);
    prismaLike.knowledge_point.findMany.mockResolvedValue([
      { id: 10n, code: 'MATH.G2T2.010', title: '表内除法', subject: 'math', description: null },
      { id: 20n, code: 'MATH.G2T2.011', title: '余数的除法', subject: 'math', description: '' },
    ]);

    const rows = await service.listByUnit('102');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ id: '10', code: 'MATH.G2T2.010' });
    expect(prismaLike.knowledge_point.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: [10n, 20n] } },
        orderBy: [{ code: 'asc' }],
      }),
    );
  });

  it('listByUnit：单元无关联 → [] 且不查 kp 表', async () => {
    prismaLike.node_knowledge.findMany.mockResolvedValue([]);
    const rows = await service.listByUnit('999');
    expect(rows).toEqual([]);
    expect(prismaLike.knowledge_point.findMany).not.toHaveBeenCalled();
  });

  it('listByUnit：unitId 非整数 → VALIDATION_FAILED', async () => {
    await expect(service.listByUnit('xxx')).rejects.toMatchObject({
      errorKey: 'VALIDATION_FAILED',
    });
  });

  it('search：仅 subject → where 只带 subject，默认 take 100', async () => {
    prismaLike.knowledge_point.findMany.mockResolvedValue([]);
    await service.search({ subject: 'math' });
    expect(prismaLike.knowledge_point.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { subject: 'math' },
        take: 100,
      }),
    );
  });

  it('search：subject + q → where 含 contains', async () => {
    prismaLike.knowledge_point.findMany.mockResolvedValue([
      { id: 1n, code: 'MATH.G2T2.001', title: '100 以内加法', subject: 'math', description: '不进位' },
    ]);
    const rows = await service.search({ subject: 'math', q: '加法' });
    expect(rows).toHaveLength(1);
    expect(prismaLike.knowledge_point.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { subject: 'math', title: { contains: '加法' } },
      }),
    );
  });
});
