import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BusinessException } from '../common/errors/business.exception';

export interface UnitView {
  id: string;
  textbookId: string;
  level: number;
  idx: number;
  title: string;
  status: string;
  /** 该单元关联的 kp 条数（用于前端右侧徽标显示） */
  kpCount: number;
}

@Injectable()
export class UnitsService {
  constructor(private readonly prisma: PrismaService) {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private get db(): any {
    return this.prisma as unknown as {
      textbook: { findUnique: Function };
      textbook_node: { findMany: Function };
      node_knowledge: { groupBy?: Function; findMany: Function };
    };
  }

  /** BigInt 序列化：Prisma 的 BigInt 字段 -> string（避免 JSON 精度丢失） */
  private toStr(v: bigint | number | string | null | undefined): string {
    if (v === null || v === undefined) return '';
    return typeof v === 'bigint' ? v.toString() : String(v);
  }

  async listByTextbook(textbookIdStr: string): Promise<UnitView[]> {
    let textbookId: bigint;
    try {
      textbookId = BigInt(textbookIdStr);
    } catch {
      throw new BusinessException('VALIDATION_FAILED', { field: 'textbookId', reason: 'not-integer' });
    }

    const tb = await this.db.textbook.findUnique({ where: { id: textbookId } });
    if (!tb) throw new BusinessException('NOT_FOUND', { resource: 'textbook', id: textbookIdStr });
    if (tb.status !== 'published') {
      // 草稿/下架的教材不露给 C 端
      throw new BusinessException('NOT_FOUND', { resource: 'textbook', reason: 'not-published' });
    }

    const nodes = await this.db.textbook_node.findMany({
      where: { textbook_id: textbookId, level: 1, status: 'published' },
      orderBy: [{ idx: 'asc' }],
    });

    if (nodes.length === 0) return [];

    // 一次性把所有 unit 的 kp 数拉出来；Prisma 支持 groupBy，我们兼容老版本用 findMany + JS reduce
    const nodeIds: bigint[] = nodes.map((n: { id: bigint }) => n.id);
    const links: Array<{ node_id: bigint }> = await this.db.node_knowledge.findMany({
      where: { node_id: { in: nodeIds } },
      select: { node_id: true },
    });

    const countByNode = new Map<string, number>();
    for (const l of links) {
      const key = this.toStr(l.node_id);
      countByNode.set(key, (countByNode.get(key) ?? 0) + 1);
    }

    return nodes.map((n: { id: bigint; textbook_id: bigint; level: number; idx: number; title: string; status: string }) => ({
      id: this.toStr(n.id),
      textbookId: this.toStr(n.textbook_id),
      level: n.level,
      idx: n.idx,
      title: n.title,
      status: n.status,
      kpCount: countByNode.get(this.toStr(n.id)) ?? 0,
    }));
  }
}
