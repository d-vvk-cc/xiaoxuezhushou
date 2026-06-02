import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { BusinessException } from '../../common/errors/business.exception';
import { CreateAdminTextbookDto } from './dto/create-admin-textbook.dto';
import { UpdateAdminTextbookDto } from './dto/update-admin-textbook.dto';
import { ListAdminTextbooksQueryDto } from './dto/list-admin-textbooks.query.dto';

export interface AdminTextbookView {
  id: string;
  subject: string;
  publisher: string;
  grade: number;
  term: number;
  versionYear: number;
  status: 'draft' | 'reprocessing' | 'published' | 'retired';
  coverUrl: string | null;
  createdAt: Date;
}

type TextbookStatus = AdminTextbookView['status'];

/**
 * 后台教材 CRUD。DDL 关键约束：
 *   - status ∈ (draft, reprocessing, published, retired)
 *   - UNIQUE(subject, publisher, grade, term, version_year)
 *
 * 状态机（MVP 版，够用就好）：
 *   draft ──publish──▶ published ──retire──▶ retired
 *                     ▲                        │
 *                     └──────republish─────────┘
 *
 * 出题/嵌入类 reprocessing 状态 MVP 暂不暴露给运营手动切，Sprint 3 再补。
 */
@Injectable()
export class AdminTextbooksService {
  private readonly log = new Logger(AdminTextbooksService.name);

  constructor(private readonly prisma: PrismaService) {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private get db(): any {
    return this.prisma as unknown as {
      textbook: {
        findMany: Function;
        findFirst: Function;
        findUnique: Function;
        create: Function;
        update: Function;
      };
    };
  }

  private toBigInt(s: string): bigint {
    try {
      return BigInt(s);
    } catch {
      throw new BusinessException('VALIDATION_FAILED', { value: s });
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private toView(row: any): AdminTextbookView {
    return {
      id: String(row.id),
      subject: row.subject,
      publisher: row.publisher,
      grade: row.grade,
      term: row.term,
      versionYear: row.version_year,
      status: row.status,
      coverUrl: row.cover_url ?? null,
      createdAt: row.created_at,
    };
  }

  async list(q: ListAdminTextbooksQueryDto): Promise<AdminTextbookView[]> {
    const where: Record<string, unknown> = {};
    if (q.subject) where.subject = q.subject;
    if (q.publisher) where.publisher = q.publisher;
    if (q.grade !== undefined) where.grade = q.grade;
    if (q.term !== undefined) where.term = q.term;
    if (q.status) where.status = q.status;

    const rows = await this.db.textbook.findMany({
      where,
      orderBy: [
        { subject: 'asc' },
        { publisher: 'asc' },
        { grade: 'asc' },
        { term: 'asc' },
        { version_year: 'desc' },
      ],
      take: 200,
    });
    return rows.map((r: Parameters<typeof this.toView>[0]) => this.toView(r));
  }

  async getOne(id: string): Promise<AdminTextbookView> {
    const row = await this.db.textbook.findUnique({ where: { id: this.toBigInt(id) } });
    if (!row) throw new BusinessException('NOT_FOUND', { textbookId: id });
    return this.toView(row);
  }

  async create(dto: CreateAdminTextbookDto): Promise<AdminTextbookView> {
    // 前置唯一键检测，给出业务错误而不是 P2002
    const dup = await this.db.textbook.findFirst({
      where: {
        subject: dto.subject,
        publisher: dto.publisher,
        grade: dto.grade,
        term: dto.term,
        version_year: dto.versionYear,
      },
      select: { id: true },
    });
    if (dup) {
      throw new BusinessException('TEXTBOOK_EDITION_DUP', {
        subject: dto.subject,
        publisher: dto.publisher,
        grade: dto.grade,
        term: dto.term,
        versionYear: dto.versionYear,
      });
    }

    const row = await this.db.textbook.create({
      data: {
        subject: dto.subject,
        publisher: dto.publisher,
        grade: dto.grade,
        term: dto.term,
        version_year: dto.versionYear,
        status: 'draft',
        cover_url: dto.coverUrl ?? null,
      },
    });
    this.log.log(`[admin-textbooks] create id=${row.id} ${dto.subject}/${dto.publisher} g${dto.grade}t${dto.term}v${dto.versionYear}`);
    return this.toView(row);
  }

  async update(id: string, dto: UpdateAdminTextbookDto): Promise<AdminTextbookView> {
    await this.getOne(id); // 404 check

    const patch: Record<string, unknown> = {};
    if (dto.coverUrl !== undefined) patch.cover_url = dto.coverUrl;

    if (Object.keys(patch).length === 0) {
      // 没任何修改项 → 直接返回现有记录，不写 DB（避免触发无意义的 updated_at）
      return this.getOne(id);
    }

    const row = await this.db.textbook.update({
      where: { id: this.toBigInt(id) },
      data: patch,
    });
    this.log.log(`[admin-textbooks] update id=${id} keys=${Object.keys(patch).join(',')}`);
    return this.toView(row);
  }

  /**
   * 发布：draft | retired → published
   * retired 的可以重新发布（republish），避免运营"误下架"只能重建。
   */
  async publish(id: string): Promise<AdminTextbookView> {
    const cur = await this.getOne(id);
    this.assertTransition(cur.status, 'published');

    const row = await this.db.textbook.update({
      where: { id: this.toBigInt(id) },
      data: { status: 'published' },
    });
    this.log.log(`[admin-textbooks] publish id=${id} from=${cur.status}`);
    return this.toView(row);
  }

  /**
   * 下架：published → retired
   * 下架只是不再在家长端出现，不会影响已绑定的孩子（绑定依旧有效，
   * 家长能继续做题；避免运营误操作炸掉业务）。
   */
  async retire(id: string): Promise<AdminTextbookView> {
    const cur = await this.getOne(id);
    this.assertTransition(cur.status, 'retired');

    const row = await this.db.textbook.update({
      where: { id: this.toBigInt(id) },
      data: { status: 'retired' },
    });
    this.log.log(`[admin-textbooks] retire id=${id} from=${cur.status}`);
    return this.toView(row);
  }

  private assertTransition(from: TextbookStatus, to: TextbookStatus) {
    const ok: Record<TextbookStatus, TextbookStatus[]> = {
      draft: ['published'],
      reprocessing: ['published'], // Sprint 3 嵌入完成后由 job 切换，这里允许
      published: ['retired'],
      retired: ['published'],
    };
    if (!ok[from]?.includes(to)) {
      throw new BusinessException('TEXTBOOK_STATUS_INVALID', { from, to });
    }
  }
}
