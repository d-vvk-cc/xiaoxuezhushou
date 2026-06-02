import { Controller, Get, Query } from '@nestjs/common';
import { UnitsService } from './units.service';
import { ListUnitsQueryDto } from './dto/list-units.query.dto';

/**
 * GET /units?textbookId=xxx
 * 给首页"选单元"用；走全局 JwtAuthGuard 鉴权。
 */
@Controller('units')
export class UnitsController {
  constructor(private readonly svc: UnitsService) {}

  @Get()
  list(@Query() q: ListUnitsQueryDto) {
    return this.svc.listByTextbook(q.textbookId);
  }
}
