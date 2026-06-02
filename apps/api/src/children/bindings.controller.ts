import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { BindingsService, BindingView } from './bindings.service';
import { CreateBindingDto } from './dto/create-binding.dto';

/**
 * A4 · 孩子-教材绑定
 * 路径：/api/v1/children/:childId/bindings
 */
@Controller('children/:childId/bindings')
export class BindingsController {
  constructor(private readonly bindings: BindingsService) {}

  @Get()
  list(
    @CurrentUser('parentId') parentId: string,
    @Param('childId', new ParseUUIDPipe()) childId: string,
  ): Promise<BindingView[]> {
    return this.bindings.list(parentId, childId);
  }

  @Post()
  create(
    @CurrentUser('parentId') parentId: string,
    @Param('childId', new ParseUUIDPipe()) childId: string,
    @Body() dto: CreateBindingDto,
  ): Promise<BindingView> {
    return this.bindings.create(parentId, childId, dto);
  }

  @Delete(':bindingId')
  remove(
    @CurrentUser('parentId') parentId: string,
    @Param('childId', new ParseUUIDPipe()) childId: string,
    @Param('bindingId', new ParseUUIDPipe()) bindingId: string,
  ): Promise<{ id: string }> {
    return this.bindings.remove(parentId, childId, bindingId);
  }
}
