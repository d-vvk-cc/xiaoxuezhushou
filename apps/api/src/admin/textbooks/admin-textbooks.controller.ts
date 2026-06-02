import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Public } from '../../auth/decorators/public.decorator';
import { AdminJwtAuthGuard } from '../../admin-auth/guards/admin-jwt-auth.guard';
import { AdminRolesGuard } from '../../admin-auth/guards/admin-roles.guard';
import { AdminRoles } from '../../admin-auth/decorators/admin-roles.decorator';
import { AdminTextbooksService } from './admin-textbooks.service';
import { CreateAdminTextbookDto } from './dto/create-admin-textbook.dto';
import { UpdateAdminTextbookDto } from './dto/update-admin-textbook.dto';
import { ListAdminTextbooksQueryDto } from './dto/list-admin-textbooks.query.dto';

/**
 * 运营后台教材 CRUD。路由前缀：/admin/textbooks/*（外叠 /api/v1/）。
 *
 * 鉴权链：
 *   1. @Public() — 绕过家长端全局 JwtAuthGuard（APP_GUARD）
 *   2. AdminJwtAuthGuard — 校验 aud=admin 的 JWT
 *   3. AdminRolesGuard — 按 @AdminRoles(...) 过滤
 *
 * 角色规划（MVP）：
 *   - list / getOne  : 任何登录管理员（content 也能只读看列表）
 *   - create / update: root | ops
 *   - publish / retire: root | ops（状态机入口）
 */
@Public()
@UseGuards(AdminJwtAuthGuard, AdminRolesGuard)
@Controller('admin/textbooks')
export class AdminTextbooksController {
  constructor(private readonly svc: AdminTextbooksService) {}

  @Get()
  list(@Query() q: ListAdminTextbooksQueryDto) {
    return this.svc.list(q);
  }

  @Get(':id')
  getOne(@Param('id') id: string) {
    return this.svc.getOne(id);
  }

  @AdminRoles('root', 'ops')
  @Post()
  create(@Body() dto: CreateAdminTextbookDto) {
    return this.svc.create(dto);
  }

  @AdminRoles('root', 'ops')
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateAdminTextbookDto) {
    return this.svc.update(id, dto);
  }

  @AdminRoles('root', 'ops')
  @Post(':id/publish')
  @HttpCode(200)
  publish(@Param('id') id: string) {
    return this.svc.publish(id);
  }

  @AdminRoles('root', 'ops')
  @Post(':id/retire')
  @HttpCode(200)
  retire(@Param('id') id: string) {
    return this.svc.retire(id);
  }
}
