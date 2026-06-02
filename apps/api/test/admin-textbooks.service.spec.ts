import { Test } from '@nestjs/testing';
import { AdminTextbooksService } from '../src/admin/textbooks/admin-textbooks.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('AdminTextbooksService', () => {
  let service: AdminTextbooksService;
  let prismaLike: {
    textbook: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prismaLike = {
      textbook: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };
    const moduleRef = await Test.createTestingModule({
      providers: [AdminTextbooksService, { provide: PrismaService, useValue: prismaLike }],
    }).compile();
    service = moduleRef.get(AdminTextbooksService);
  });

  const row = {
    id: 1001n,
    subject: 'math',
    publisher: 'pep',
    grade: 2,
    term: 2,
    version_year: 2024,
    status: 'draft',
    cover_url: null,
    created_at: new Date('2026-04-22T00:00:00Z'),
  };

  describe('list', () => {
    it('默认查全部状态 + 指定字段过滤', async () => {
      prismaLike.textbook.findMany.mockResolvedValue([row]);
      const res = await service.list({ subject: 'math', grade: 2 });
      expect(res[0].id).toBe('1001');
      expect(res[0].versionYear).toBe(2024);
      expect(prismaLike.textbook.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { subject: 'math', grade: 2 },
          take: 200,
        }),
      );
    });

    it('传 status 过滤', async () => {
      prismaLike.textbook.findMany.mockResolvedValue([]);
      await service.list({ status: 'published' });
      const args = prismaLike.textbook.findMany.mock.calls[0][0];
      expect(args.where).toEqual({ status: 'published' });
    });
  });

  describe('create', () => {
    const dto = {
      subject: 'math',
      publisher: 'pep',
      grade: 2,
      term: 2,
      versionYear: 2024,
    };

    it('唯一键命中 → TEXTBOOK_EDITION_DUP', async () => {
      prismaLike.textbook.findFirst.mockResolvedValue({ id: 1n });
      await expect(service.create(dto)).rejects.toMatchObject({
        errorKey: 'TEXTBOOK_EDITION_DUP',
      });
      expect(prismaLike.textbook.create).not.toHaveBeenCalled();
    });

    it('正常创建 → status=draft，cover_url 缺省 null', async () => {
      prismaLike.textbook.findFirst.mockResolvedValue(null);
      prismaLike.textbook.create.mockResolvedValue(row);

      const res = await service.create(dto);
      expect(res.id).toBe('1001');
      expect(res.status).toBe('draft');

      const call = prismaLike.textbook.create.mock.calls[0][0];
      expect(call.data.status).toBe('draft');
      expect(call.data.cover_url).toBeNull();
      expect(call.data.version_year).toBe(2024);
    });

    it('coverUrl 有值 → 写入 cover_url', async () => {
      prismaLike.textbook.findFirst.mockResolvedValue(null);
      prismaLike.textbook.create.mockResolvedValue({ ...row, cover_url: 'https://cdn/x.jpg' });
      await service.create({ ...dto, coverUrl: 'https://cdn/x.jpg' });
      const call = prismaLike.textbook.create.mock.calls[0][0];
      expect(call.data.cover_url).toBe('https://cdn/x.jpg');
    });
  });

  describe('getOne', () => {
    it('不存在 → NOT_FOUND', async () => {
      prismaLike.textbook.findUnique.mockResolvedValue(null);
      await expect(service.getOne('999')).rejects.toMatchObject({ errorKey: 'NOT_FOUND' });
    });

    it('非数字 id → VALIDATION_FAILED', async () => {
      await expect(service.getOne('abc')).rejects.toMatchObject({
        errorKey: 'VALIDATION_FAILED',
      });
    });
  });

  describe('update', () => {
    it('空 dto → 不写 DB，回读返回', async () => {
      prismaLike.textbook.findUnique.mockResolvedValue(row);
      const res = await service.update('1001', {});
      expect(res.id).toBe('1001');
      expect(prismaLike.textbook.update).not.toHaveBeenCalled();
    });

    it('有 coverUrl → update 并返回新视图', async () => {
      prismaLike.textbook.findUnique.mockResolvedValue(row);
      prismaLike.textbook.update.mockResolvedValue({ ...row, cover_url: 'https://cdn/y.jpg' });
      const res = await service.update('1001', { coverUrl: 'https://cdn/y.jpg' });
      expect(res.coverUrl).toBe('https://cdn/y.jpg');
      expect(prismaLike.textbook.update).toHaveBeenCalledWith({
        where: { id: 1001n },
        data: { cover_url: 'https://cdn/y.jpg' },
      });
    });
  });

  describe('publish / retire 状态机', () => {
    it('draft → published 允许', async () => {
      prismaLike.textbook.findUnique.mockResolvedValue({ ...row, status: 'draft' });
      prismaLike.textbook.update.mockResolvedValue({ ...row, status: 'published' });
      const res = await service.publish('1001');
      expect(res.status).toBe('published');
    });

    it('published → published 非法 → TEXTBOOK_STATUS_INVALID', async () => {
      prismaLike.textbook.findUnique.mockResolvedValue({ ...row, status: 'published' });
      await expect(service.publish('1001')).rejects.toMatchObject({
        errorKey: 'TEXTBOOK_STATUS_INVALID',
      });
      expect(prismaLike.textbook.update).not.toHaveBeenCalled();
    });

    it('published → retired 允许', async () => {
      prismaLike.textbook.findUnique.mockResolvedValue({ ...row, status: 'published' });
      prismaLike.textbook.update.mockResolvedValue({ ...row, status: 'retired' });
      const res = await service.retire('1001');
      expect(res.status).toBe('retired');
    });

    it('draft → retired 非法 → TEXTBOOK_STATUS_INVALID', async () => {
      prismaLike.textbook.findUnique.mockResolvedValue({ ...row, status: 'draft' });
      await expect(service.retire('1001')).rejects.toMatchObject({
        errorKey: 'TEXTBOOK_STATUS_INVALID',
      });
    });

    it('retired → published 允许（republish）', async () => {
      prismaLike.textbook.findUnique.mockResolvedValue({ ...row, status: 'retired' });
      prismaLike.textbook.update.mockResolvedValue({ ...row, status: 'published' });
      const res = await service.publish('1001');
      expect(res.status).toBe('published');
    });
  });
});
