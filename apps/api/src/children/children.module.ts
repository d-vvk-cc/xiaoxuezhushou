import { Module } from '@nestjs/common';
import { ChildrenController } from './children.controller';
import { ChildrenService } from './children.service';
import { BindingsController } from './bindings.controller';
import { BindingsService } from './bindings.service';

@Module({
  controllers: [ChildrenController, BindingsController],
  providers: [ChildrenService, BindingsService],
  exports: [ChildrenService, BindingsService],
})
export class ChildrenModule {}
