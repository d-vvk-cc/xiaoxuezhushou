import { Controller, Get, Query } from '@nestjs/common';
import { KnowledgePointsService } from './knowledge-points.service';
import { ListKpQueryDto } from './dto/list-kp.query.dto';
import { BusinessException } from '../common/errors/business.exception';

/**
 * GET /knowledge-points?unitId=xxx      → 按单元拉关联 kp（最常用）
 * GET /knowledge-points?subject=math    → 按学科拉全部（最多 100）
 * GET /knowledge-points?subject=math&q=加法 → 关键词模糊
 */
@Controller('knowledge-points')
export class KnowledgePointsController {
  constructor(private readonly svc: KnowledgePointsService) {}

  @Get()
  list(@Query() q: ListKpQueryDto) {
    if (q.unitId) return this.svc.listByUnit(q.unitId);
    if (q.subject) return this.svc.search({ subject: q.subject, q: q.q });
    throw new BusinessException('VALIDATION_FAILED', { reason: 'unitId or subject required' });
  }
}
