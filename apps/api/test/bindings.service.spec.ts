import { Test } from '@nestjs/testing';
import { BindingsService } from '../src/children/bindings.service';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * TD-01 清理后的规格：
 *   - child_textbook_binding 无 is_primary 列（DDL 上 UNIQUE(child_id, subject) 就是硬约束）
 *   - subject 从 textbook.subject 派生，不接受客户端传
 *   - BigInt ID（以字符串形式在 wire 上传递）
 */
describe('BindingsService', () => {
  let service: BindingsService;
  let prismaLike: {
    child_profile: { findFirst: jest.Mock };
    textbook: { findUnique: jest.Mock };
    child_textbook_binding: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      delete: jest.Mock;
    };
  };

  const PARENT = '1';
  const CHILD = '42';
  const TB = '1001';

  beforeEach(async () => {
    jest.clearAllMocks();
    prismaLike = {
      child_profile: { findFirst: jest.fn() },
      textbook: { findUnique: jest.fn() },
      child_textbook_binding: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
      },
    };

    const moduleRef = await Test.createTestingModule({
      providers: [BindingsService, { provide: PrismaService, useValue: prismaLike }],
    }).compile();
    service = moduleRef.get(BindingsService);

    prismaLike.child_profile.findFirst.mockResolvedValue({ id: 42n });
  });

  const textbook = {
    id: 1001n,
    subject: 'math',
    publisher: 'pep',
    grade: 2,
    term: 2,
    version_year: 2024,
    status: 'published',
  };

  const bindingRow = {
    id: 9001n,
    child_id: 42n,
    textbook_id: 1001n,
    subject: 'math',
    created_at: new Date('2026-04-22T00:00:00Z'),
    textbook,
  };

  it('create：新绑定 → subject 从 textbook 反查 + 返回视图字符串 ID', async () => {
    prismaLike.textbook.findUnique.mockResolvedValue(textbook);
    prismaLike.child_textbook_binding.findFirst.mockResolvedValue(null);
    prismaLike.child_textbook_binding.create.mockResolvedValue(bindingRow);

    const res = await service.create(PARENT, CHILD, { textbookId: TB });

    expect(res.id).toBe('9001');
    expect(res.childId).toBe('42');
    expect(res.subject).toBe('math');
    expect(res.textbook.id).toBe('1001');
    expect(res.textbook.year).toBe(2024); // version_year → year
    expect(prismaLike.child_textbook_binding.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ child_id: 42n, textbook_id: 1001n, subject: 'math' }),
      }),
    );
  });

  it('create：同 child + 同 subject 已存在 → TEXTBOOK_BINDING_DUP（前置检测，不写 DB）', async () => {
    prismaLike.textbook.findUnique.mockResolvedValue(textbook);
    prismaLike.child_textbook_binding.findFirst.mockResolvedValue({ id: 8888n });

    await expect(
      service.create(PARENT, CHILD, { textbookId: TB }),
    ).rejects.toMatchObject({ errorKey: 'TEXTBOOK_BINDING_DUP' });

    expect(prismaLike.child_textbook_binding.create).not.toHaveBeenCalled();
  });

  it('create：教材不存在 → NOT_FOUND', async () => {
    prismaLike.textbook.findUnique.mockResolvedValue(null);
    await expect(
      service.create(PARENT, CHILD, { textbookId: TB }),
    ).rejects.toMatchObject({ errorKey: 'NOT_FOUND' });
    expect(prismaLike.child_textbook_binding.create).not.toHaveBeenCalled();
  });

  it('create：孩子不归属当前 parent → CHILD_NOT_FOUND', async () => {
    prismaLike.child_profile.findFirst.mockResolvedValue(null);
    await expect(
      service.create(PARENT, CHILD, { textbookId: TB }),
    ).rejects.toMatchObject({ errorKey: 'CHILD_NOT_FOUND' });
    expect(prismaLike.textbook.findUnique).not.toHaveBeenCalled();
  });

  it('create：textbookId 非数字字符串 → VALIDATION_FAILED', async () => {
    await expect(
      service.create(PARENT, CHILD, { textbookId: 'not-a-bigint' }),
    ).rejects.toMatchObject({ errorKey: 'VALIDATION_FAILED' });
  });

  it('list：按 created_at 升序返回视图', async () => {
    prismaLike.child_textbook_binding.findMany.mockResolvedValue([bindingRow]);
    const rows = await service.list(PARENT, CHILD);

    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe('9001');
    expect(rows[0].subject).toBe('math');
    expect(prismaLike.child_textbook_binding.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { child_id: 42n },
        orderBy: [{ created_at: 'asc' }],
      }),
    );
  });

  it('remove：属于该孩子 → 删除成功', async () => {
    prismaLike.child_textbook_binding.findFirst.mockResolvedValue({ id: 9001n });
    prismaLike.child_textbook_binding.delete.mockResolvedValue({ id: 9001n });

    const res = await service.remove(PARENT, CHILD, '9001');
    expect(res).toEqual({ id: '9001' });
    expect(prismaLike.child_textbook_binding.delete).toHaveBeenCalledWith({
      where: { id: 9001n },
    });
  });

  it('remove：binding 不属于该孩子 → NOT_FOUND', async () => {
    prismaLike.child_textbook_binding.findFirst.mockResolvedValue(null);
    await expect(service.remove(PARENT, CHILD, '9999')).rejects.toMatchObject({
      errorKey: 'NOT_FOUND',
    });
    expect(prismaLike.child_textbook_binding.delete).not.toHaveBeenCalled();
  });
});
