import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BusinessException } from '../common/errors/business.exception';

export interface KnowledgePointView {
  id: string;
  code: string;
  title: string;
  subject: string;
  description: string | null;
}

interface KpRow {
  id: bigint;
  code: string;
  title: string;
  subject: string;
  description: string | null;
}

@Injectable()
export class KnowledgePointsService {
  constructor(private readonly prisma: PrismaService) {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private get db(): any {
    return this.prisma as unknown as {
      knowledge_point: { findMany: Function };
      node_knowledge: { findMany: Function };
    };
  }

  private toView(r: KpRow): KnowledgePointView {
    return {
      id: typeof r.id === 'bigint' ? r.id.toString() : String(r.id),
      code: r.code,
      title: r.title,
      subject: r.subject,
      description: r.description,
    };
  }

  /** 按单元返回关联的 kp（多对多，经 node_knowledge） */
  async listByUnit(unitIdStr: string): Promise<KnowledgePointView[]> {
    let unitId: bigint;
    try {
      unitId = BigInt(unitIdStr);
    } catch {
      throw new BusinessException('VALIDATION_FAILED', { field: 'unitId', reason: 'not-integer' });
    }

    const links: Array<{ kp_id: bigint }> = await this.db.node_knowledge.findMany({
      where: { node_id: unitId },
      select: { kp_id: true },
    });
    if (links.length === 0) return [];

    const kpIds = links.map((l) => l.kp_id);
    const rows: KpRow[] = await this.db.knowledge_point.findMany({
      where: { id: { in: kpIds } },
      orderBy: [{ code: 'asc' }],
    });
    return rows.map((r) => this.toView(r));
  }

  /** 按学科 / 标题关键词兜底查（运营后台、备选场景用） */
  async search(params: { subject?: string; q?: string }): Promise<KnowledgePointView[]> {
    const where: Record<string, unknown> = {};
    if (params.subject) where.subject = params.subject;
    if (params.q) where.title = { contains: params.q };
    const rows: KpRow[] = await this.db.knowledge_point.findMany({
      where,
      orderBy: [{ code: 'asc' }],
      take: 100,
    });
    return rows.map((r) => this.toView(r));
  }
}
