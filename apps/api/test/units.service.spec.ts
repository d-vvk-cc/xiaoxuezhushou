import { Test } from '@nestjs/testing';
import { UnitsService } from '../src/units/units.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('UnitsService', () => {
  let service: UnitsService;
  let prismaLike: {
    textbook: { findUnique: jest.Mock };
    textbook_node: { findMany: jest.Mock };
    node_knowledge: { findMany: jest.Mock };
  };

  const TB_ID = 42n;

  beforeEach(async () => {
    jest.clearAllMocks();
    prismaLike = {
      textbook: { findUnique: jest.fn() },
      textbook_node: { findMany: jest.fn() },
      node_knowledge: { findMany: jest.fn() },
    };
    const m = await Test.createTestingModule({
      providers: [UnitsService, { provide: PrismaService, useValue: prismaLike }],
    }).compile();
    service = m.get(UnitsService);
  });

  const publishedTextbook = { id: TB_ID, status: 'published' };

  it('正常路径：返回按 idx 升序的单元 + kpCount', async () => {
    prismaLike.textbook.findUnique.mockResolvedValue(publishedTextbook);
    prismaLike.textbook_node.findMany.mockResolvedValue([
      { id: 101n, textbook_id: TB_ID, level: 1, idx: 1, title: '数据收集整理', status: 'published' },
      { id: 102n, textbook_id: TB_ID, level: 1, idx: 2, title: '表内除法（一）', status: 'published' },
    ]);
    prismaLike.node_knowledge.findMany.mockResolvedValue([
      { node_id: 101n },
      { node_id: 102n },
      { node_id: 102n },
      { node_id: 102n },
    ]);

    const rows = await service.listByTextbook(TB_ID.toString());
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ id: '101', idx: 1, title: '数据收集整理', kpCount: 1 });
    expect(rows[1]).toMatchObject({ id: '102', idx: 2, kpCount: 3 });
  });

  it('textbook 不存在 → NOT_FOUND', async () => {
    prismaLike.textbook.findUnique.mockResolvedValue(null);
    await expect(service.listByTextbook('42')).rejects.toMatchObject({ errorKey: 'NOT_FOUND' });
  });

  it('textbook 草稿态 → NOT_FOUND（不露给 C 端）', async () => {
    prismaLike.textbook.findUnique.mockResolvedValue({ id: TB_ID, status: 'draft' });
    await expect(service.listByTextbook('42')).rejects.toMatchObject({ errorKey: 'NOT_FOUND' });
    expect(prismaLike.textbook_node.findMany).not.toHaveBeenCalled();
  });

  it('textbookId 不是整数字符串 → VALIDATION_FAILED', async () => {
    await expect(service.listByTextbook('not-a-number')).rejects.toMatchObject({
      errorKey: 'VALIDATION_FAILED',
    });
    expect(prismaLike.textbook.findUnique).not.toHaveBeenCalled();
  });

  it('没有 published 单元 → 返回空数组，不查 node_knowledge', async () => {
    prismaLike.textbook.findUnique.mockResolvedValue(publishedTextbook);
    prismaLike.textbook_node.findMany.mockResolvedValue([]);
    const rows = await service.listByTextbook(TB_ID.toString());
    expect(rows).toEqual([]);
    expect(prismaLike.node_knowledge.findMany).not.toHaveBeenCalled();
  });
});
