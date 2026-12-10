import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { RequiresPermission } from '../auth/decorators/require-permission.decorator';
import { AdminServiceLineDto } from '@shared/category';
import { CategoriesService } from './categories.service';
import { CreateServiceLineDto } from './dto/create-service-line.dto';
import { UpdateServiceLineDto } from './dto/update-service-line.dto';

// 🛡️ manageTaxonomy — direct admin CRUD over the top level of the taxonomy (service lines).
@Roles('admin')
@RequiresPermission('manageTaxonomy')
@Controller('admin/service-lines')
export class AdminServiceLinesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  list(): Promise<AdminServiceLineDto[]> {
    return this.categoriesService.adminListServiceLines();
  }

  @Post()
  create(@Body() dto: CreateServiceLineDto): Promise<AdminServiceLineDto> {
    return this.categoriesService.createServiceLine(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateServiceLineDto): Promise<AdminServiceLineDto> {
    return this.categoriesService.updateServiceLine(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.categoriesService.removeServiceLine(id);
  }
}
