import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ChildrenService, ChildMutationResult, ChildView } from './children.service';
import { CreateChildDto } from './dto/create-child.dto';
import { UpdateChildDto } from './dto/update-child.dto';

/**
 * A3 · 孩子档案 CRUD
 * 路径：/api/v1/children
 * 所有路由默认走全局 JwtAuthGuard，@CurrentUser('parentId') 拿当前登录家长
 */
@Controller('children')
export class ChildrenController {
  constructor(private readonly children: ChildrenService) {}

  @Post()
  create(
    @CurrentUser('parentId') parentId: string,
    @Body() dto: CreateChildDto,
  ): Promise<ChildMutationResult> {
    return this.children.create(parentId, dto);
  }

  @Get()
  list(@CurrentUser('parentId') parentId: string): Promise<ChildView[]> {
    return this.children.list(parentId);
  }

  @Get(':id')
  get(
    @CurrentUser('parentId') parentId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ChildView> {
    return this.children.get(parentId, id);
  }

  @Patch(':id')
  update(
    @CurrentUser('parentId') parentId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateChildDto,
  ): Promise<ChildMutationResult> {
    return this.children.update(parentId, id, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser('parentId') parentId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<{ id: string; status: 'deleted' }> {
    return this.children.remove(parentId, id);
  }
}
