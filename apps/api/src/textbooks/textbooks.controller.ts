import { Controller, Get, Query } from '@nestjs/common';
import { TextbooksService } from './textbooks.service';
import { ListTextbooksQueryDto } from './dto/list-textbooks.query.dto';

/**
 * GET /textbooks 给小程序"选教材"页用。
 * 全部走鉴权（与 app.module 全局 Guard 一致），无需返回草稿态。
 */
@Controller('textbooks')
export class TextbooksController {
  constructor(private readonly svc: TextbooksService) {}

  @Get()
  list(@Query() q: ListTextbooksQueryDto) {
    return this.svc.list(q);
  }
}
