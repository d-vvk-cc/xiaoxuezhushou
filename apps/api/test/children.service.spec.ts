import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ChildrenService } from '../src/children/children.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { ChildGender } from '../src/children/dto/create-child.dto';
import { BusinessException } from '../src/common/errors/business.exception';

describe('ChildrenService', () => {
  let service: ChildrenService;
  let prismaLike: {
    child_profile: {
      count: jest.Mock;
      create: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
  };

  const PARENT = 'parent-1';

  beforeEach(async () => {
    jest.clearAllMocks();
    prismaLike = {
      child_profile: {
        count: jest.fn(),
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        ChildrenService,
        { provide: PrismaService, useValue: prismaLike },
        {
          provide: ConfigService,
          useValue: { get: (k: string) => (k === 'biz.maxChildProfiles' ? 5 : undefined) },
        },
      ],
    }).compile();
    service = moduleRef.get(ChildrenService);
  });

  const baseRow = {
    id: 'c-1',
    nickname: '小明',
    gender: 'male',
    grade: 2,
    birthday: new Date('2017-05-20'),
    status: 'active',
    created_at: new Date('2026-04-22'),
  };

  it('create：低于上限 → 成功，返回 child + warnings[]', async () => {
    prismaLike.child_profile.count.mockResolvedValue(2);
    prismaLike.child_profile.create.mockResolvedValue(baseRow);

    const res = await service.create(PARENT, {
      nickname: '小明',
      gender: ChildGender.MALE,
      grade: 2,
      birthday: '2017-05-20',
    });

    expect(res.child.id).toBe('c-1');
    expect(res.child.birthday).toBe('2017-05-20');
    expect(Array.isArray(res.warnings)).toBe(true);
    expect(prismaLike.child_profile.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ parent_id: PARENT, grade: 2, status: 'active' }),
      }),
    );
  });

  it('create：已满 5 个 → CHILD_LIMIT_REACHED', async () => {
    prismaLike.child_profile.count.mockResolvedValue(5);
    await expect(
      service.create(PARENT, {
        nickname: 'x',
        gender: ChildGender.FEMALE,
        grade: 1,
        birthday: '2020-01-01',
      }),
    ).rejects.toMatchObject({ errorKey: 'CHILD_LIMIT_REACHED' });
    expect(prismaLike.child_profile.create).not.toHaveBeenCalled();
  });

  it('get：不归属当前 parent → CHILD_NOT_FOUND', async () => {
    prismaLike.child_profile.findFirst.mockResolvedValue(null);
    await expect(service.get(PARENT, 'c-2')).rejects.toBeInstanceOf(BusinessException);
  });

  it('list：只返回 !deleted 的，按 created_at asc', async () => {
    prismaLike.child_profile.findMany.mockResolvedValue([baseRow, { ...baseRow, id: 'c-2' }]);
    const rows = await service.list(PARENT);
    expect(rows).toHaveLength(2);
    expect(prismaLike.child_profile.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ parent_id: PARENT, NOT: { status: 'deleted' } }),
        orderBy: { created_at: 'asc' },
      }),
    );
  });

  it('update：只传 nickname → 用现有 grade/birthday 计算 warning', async () => {
    prismaLike.child_profile.findFirst.mockResolvedValue(baseRow);
    prismaLike.child_profile.update.mockResolvedValue({ ...baseRow, nickname: '新名' });

    const res = await service.update(PARENT, 'c-1', { nickname: '新名' });
    expect(res.child.nickname).toBe('新名');
    expect(prismaLike.child_profile.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { nickname: '新名' } }),
    );
  });

  it('update：没传任何字段 → 不调 update，只返 warnings', async () => {
    prismaLike.child_profile.findFirst.mockResolvedValue(baseRow);
    const res = await service.update(PARENT, 'c-1', {});
    expect(prismaLike.child_profile.update).not.toHaveBeenCalled();
    expect(res.child.id).toBe('c-1');
  });

  it('remove：软删成功 → status=deleted', async () => {
    prismaLike.child_profile.findFirst.mockResolvedValue(baseRow);
    prismaLike.child_profile.update.mockResolvedValue({ ...baseRow, status: 'deleted' });
    const res = await service.remove(PARENT, 'c-1');
    expect(res).toEqual({ id: 'c-1', status: 'deleted' });
    expect(prismaLike.child_profile.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'deleted' } }),
    );
  });
});
