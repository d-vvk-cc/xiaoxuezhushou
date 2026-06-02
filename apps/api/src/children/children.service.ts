import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { BusinessException } from '../common/errors/business.exception';
import { CreateChildDto } from './dto/create-child.dto';
import { UpdateChildDto } from './dto/update-child.dto';
import { checkGradeBirthday, GradeCheckWarning } from './grade-check.util';

export interface ChildView {
  id: string;
  nickname: string;
  gender: string;
  grade: number;
  birthday: string;
  status: string;
  createdAt: Date;
}

export interface ChildMutationResult {
  child: ChildView;
  warnings: GradeCheckWarning[];
}

@Injectable()
export class ChildrenService {
  private readonly log = new Logger(ChildrenService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cfg: ConfigService,
  ) {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private get db(): any {
    return this.prisma as unknown as {
      child_profile: {
        count: Function;
        create: Function;
        findMany: Function;
        findFirst: Function;
        update: Function;
      };
    };
  }

  private maxPerParent(): number {
    return this.cfg.get<number>('biz.maxChildProfiles') ?? 5;
  }

  private toView(row: {
    id: string;
    nickname: string;
    gender: string;
    grade: number;
    birthday: Date | string;
    status: string;
    created_at: Date;
  }): ChildView {
    const bd = typeof row.birthday === 'string' ? row.birthday : row.birthday.toISOString().slice(0, 10);
    return {
      id: row.id,
      nickname: row.nickname,
      gender: row.gender,
      grade: row.grade,
      birthday: bd,
      status: row.status,
      createdAt: row.created_at,
    };
  }

  /** 找到且归属当前 parent、未删除 */
  private async findOwned(parentId: string, childId: string) {
    const row = await this.db.child_profile.findFirst({
      where: { id: childId, parent_id: parentId, NOT: { status: 'deleted' } },
    });
    if (!row) throw new BusinessException('CHILD_NOT_FOUND', { childId });
    return row;
  }

  async create(parentId: string, dto: CreateChildDto): Promise<ChildMutationResult> {
    const limit = this.maxPerParent();
    const count = await this.db.child_profile.count({
      where: { parent_id: parentId, NOT: { status: 'deleted' } },
    });
    if (count >= limit) {
      throw new BusinessException('CHILD_LIMIT_REACHED', { limit, current: count });
    }

    const row = await this.db.child_profile.create({
      data: {
        parent_id: parentId,
        nickname: dto.nickname,
        gender: dto.gender,
        grade: dto.grade,
        birthday: new Date(dto.birthday),
        status: 'active',
      },
    });
    this.log.log(`[children] new ${row.id} parent=${parentId} grade=${dto.grade}`);

    return {
      child: this.toView(row),
      warnings: checkGradeBirthday(dto.grade, dto.birthday),
    };
  }

  async list(parentId: string): Promise<ChildView[]> {
    const rows = await this.db.child_profile.findMany({
      where: { parent_id: parentId, NOT: { status: 'deleted' } },
      orderBy: { created_at: 'asc' },
    });
    return rows.map((r: Parameters<typeof this.toView>[0]) => this.toView(r));
  }

  async get(parentId: string, childId: string): Promise<ChildView> {
    const row = await this.findOwned(parentId, childId);
    return this.toView(row);
  }

  async update(
    parentId: string,
    childId: string,
    dto: UpdateChildDto,
  ): Promise<ChildMutationResult> {
    const current = await this.findOwned(parentId, childId);

    const patch: Record<string, unknown> = {};
    if (dto.nickname !== undefined) patch.nickname = dto.nickname;
    if (dto.gender !== undefined) patch.gender = dto.gender;
    if (dto.grade !== undefined) patch.grade = dto.grade;
    if (dto.birthday !== undefined) patch.birthday = new Date(dto.birthday);

    const row = Object.keys(patch).length
      ? await this.db.child_profile.update({ where: { id: childId }, data: patch })
      : current;

    const effectiveGrade = (dto.grade ?? current.grade) as number;
    const effectiveBirthday =
      dto.birthday ?? (current.birthday as Date).toISOString().slice(0, 10);

    return {
      child: this.toView(row),
      warnings: checkGradeBirthday(effectiveGrade, effectiveBirthday),
    };
  }

  /** 软删除：status = 'deleted'。后续若要恢复可走运营后台。 */
  async remove(parentId: string, childId: string): Promise<{ id: string; status: 'deleted' }> {
    await this.findOwned(parentId, childId);
    await this.db.child_profile.update({ where: { id: childId }, data: { status: 'deleted' } });
    this.log.log(`[children] soft-deleted ${childId} parent=${parentId}`);
    return { id: childId, status: 'deleted' };
  }
}
