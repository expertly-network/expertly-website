import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { RequiresPermission } from '../auth/decorators/require-permission.decorator';
import { ServiceDto, ServiceUsageDto } from '@shared/service';
import { ServicesService } from './services.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { DeleteServiceQueryDto } from './dto/delete-service-query.dto';

// 🛡️ manageTaxonomy — services are always created scoped under their category.
@Roles('admin')
@RequiresPermission('manageTaxonomy')
@Controller('admin')
export class AdminServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Post('categories/:categoryId/services')
  create(@Param('categoryId', ParseUUIDPipe) categoryId: string, @Body() dto: CreateServiceDto): Promise<ServiceDto> {
    return this.servicesService.create(categoryId, dto);
  }

  // Who a move or delete would affect — the admin page shows it before either.
  @Get('services/:id/usage')
  usage(@Param('id', ParseUUIDPipe) id: string): Promise<ServiceUsageDto> {
    return this.servicesService.usage(id);
  }

  @Patch('services/:id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateServiceDto): Promise<ServiceDto> {
    return this.servicesService.update(id, dto);
  }

  @Delete('services/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string, @Query() query: DeleteServiceQueryDto): Promise<void> {
    return this.servicesService.remove(id, query.reassignTo);
  }
}
