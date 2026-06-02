import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface TextbookQuery {
  subject?: string;
  publisher?: string;
  grade?: number;
  term?: number;
}

export interface TextbookView {
  id: string;
  subject: string;
  publisher: string;
  grade: number;
  term: number;
  year: number;
  status: string;
}

@Injectable()
export class TextbooksService {
  constructor(private readonly prisma: PrismaService) {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private get db(): any {
    return this.prisma as unknown as {
      textbook: { findMany: Function };
    };
  }

  async list(q: TextbookQuery): Promise<TextbookView[]> {
    const where: Record<string, unknown> = { status: 'published' };
    if (q.subject) where.subject = q.subject;
    if (q.publisher) where.publisher = q.publisher;
    if (q.grade !== undefined) where.grade = q.grade;
    if (q.term !== undefined) where.term = q.term;

    const rows = await this.db.textbook.findMany({
      where,
      orderBy: [{ publisher: 'asc' }, { grade: 'asc' }, { term: 'asc' }],
      take: 100,
    });
    return rows.map((r: TextbookView) => ({
      id: r.id,
      subject: r.subject,
      publisher: r.publisher,
      grade: r.grade,
      term: r.term,
      year: r.year,
      status: r.status,
    }));
  }
}
