import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BusinessException } from '../common/errors/business.exception';
import { CreateBindingDto } from './dto/create-binding.dto';

/**
 * 视图对齐 Phase 5 API 契约。注意：
 *   - 所有 id 都是 string（BigInt → string，TD-03 契约）
 *   - 没有 isPrimary：0001 DDL 的 `child_textbook_binding UNIQUE(child_id, subject)`
 *     已保证一个孩子同学科只能绑一本，"主教材"就是唯一的那本（TD-01 已清理）
 */
export interface BindingView {
  id: string;
  childId: string;
  subject: string;
  textbook: {
    id: string;
    subject: string;
    publisher: string;
    grade: number;
    term: number;
    year: number;
    status: string;
  };
  createdAt: Date;
}

@Injectable()
export class BindingsService {
  private readonly log = new Logger(BindingsService.name);

  constructor(private readonly prisma: PrismaService) {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private get db(): any {
    return this.prisma as unknown as {
      child_profile: { findFirst: Function };
      textbook: { findUnique: Function };
      child_textbook_binding: {
        findFirst: Function;
        findMany: Function;
        create: Function;
        delete: Function;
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

  private async ensureOwnedChild(parentId: string, childId: string) {
    const child = await this.db.child_profile.findFirst({
      where: {
        id: this.toBigInt(childId),
        parent_id: this.toBigInt(parentId),
        NOT: { status: 'deleted' },
      },
      select: { id: true },
    });
    if (!child) throw new BusinessException('CHILD_NOT_FOUND', { childId });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private toView(row: any): BindingView {
    return {
      id: String(row.id),
      childId: String(row.child_id),
      subject: row.subject,
      createdAt: row.created_at,
      textbook: {
        id: String(row.textbook.id),
        subject: row.textbook.subject,
        publisher: row.textbook.publisher,
        grade: row.textbook.grade,
        term: row.textbook.term,
        year: row.textbook.version_year ?? row.textbook.year,
        status: row.textbook.status,
      },
    };
  }

  async list(parentId: string, childId: string): Promise<BindingView[]> {
    await this.ensureOwnedChild(parentId, childId);
    const rows = await this.db.child_textbook_binding.findMany({
      where: { child_id: this.toBigInt(childId) },
      include: { textbook: true },
      orderBy: [{ created_at: 'asc' }],
    });
    return rows.map((r: Parameters<typeof this.toView>[0]) => this.toView(r));
  }

  async create(
    parentId: string,
    childId: string,
    dto: CreateBindingDto,
  ): Promise<BindingView> {
    await this.ensureOwnedChild(parentId, childId);

    const textbookId = this.toBigInt(dto.textbookId);
    const textbook = await this.db.textbook.findUnique({ where: { id: textbookId } });
    if (!textbook) throw new BusinessException('NOT_FOUND', { textbookId: dto.textbookId });

    // subject 从 textbook 上反查，避免客户端传错导致 schema 不一致
    const subject = textbook.subject;

    // 软校验：同孩子 + 同学科不能重复。DB 层 UNIQUE 是最终保障；
    // 这里前置查一次是为了给出语义更清晰的 TEXTBOOK_BINDING_DUP
    // 而不是让前端拿到 Prisma P2002。
    const dup = await this.db.child_textbook_binding.findFirst({
      where: { child_id: this.toBigInt(childId), subject },
      select: { id: true },
    });
    if (dup) {
      throw new BusinessException('TEXTBOOK_BINDING_DUP', {
        childId,
        subject,
        hint: '该孩子已绑定同学科教材；如需更换，请先解绑旧的再绑新的',
      });
    }

    const row = await this.db.child_textbook_binding.create({
      data: {
        child_id: this.toBigInt(childId),
        textbook_id: textbookId,
        subject,
      },
      include: { textbook: true },
    });

    this.log.log(`[bindings] bind child=${childId} textbook=${dto.textbookId} subject=${subject}`);
    return this.toView(row);
  }

  async remove(parentId: string, childId: string, bindingId: string): Promise<{ id: string }> {
    await this.ensureOwnedChild(parentId, childId);
    const row = await this.db.child_textbook_binding.findFirst({
      where: { id: this.toBigInt(bindingId), child_id: this.toBigInt(childId) },
      select: { id: true },
    });
    if (!row) throw new BusinessException('NOT_FOUND', { bindingId });

    await this.db.child_textbook_binding.delete({ where: { id: this.toBigInt(bindingId) } });
    this.log.log(`[bindings] unbind ${bindingId}`);
    return { id: bindingId };
  }
}
