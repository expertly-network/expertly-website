import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { ServiceDto, ServiceUsageDto } from '@shared/service';
import { ServicesRepository, type ServiceRow, type ServiceUsageRow } from './services.repository';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';

// Usage that blocks a plain delete. Consultation requests don't: their FK is ON DELETE SET NULL.
const isInUse = (u: ServiceUsageRow) => u.memberCount + u.articleCount + u.applicationCount + u.peerConnectCount > 0;

@Injectable()
export class ServicesService {
  constructor(private readonly servicesRepository: ServicesRepository) {}

  async create(categoryId: string, dto: CreateServiceDto): Promise<ServiceDto> {
    const sortOrder = (await this.servicesRepository.findMaxSortOrderInCategory(categoryId)) + 1;
    const inserted = await this.servicesRepository.insert({
      category_id: categoryId,
      name: dto.name,
      is_custom: dto.isCustom ?? false,
      sort_order: sortOrder,
    });
    return this.toDto(inserted);
  }

  async usage(id: string): Promise<ServiceUsageDto> {
    await this.requireService(id);
    const u = await this.servicesRepository.usage(id);
    return { serviceId: id, ...u, inUse: isInUse(u) };
  }

  async update(id: string, dto: UpdateServiceDto): Promise<ServiceDto> {
    if (dto.reassignToServiceId !== undefined && dto.categoryId === undefined) {
      throw new BadRequestException({
        code: 'REASSIGN_REQUIRES_MOVE',
        message: 'reassignToServiceId is only used together with categoryId.',
      });
    }
    const patch: Record<string, unknown> = {};
    if (dto.categoryId !== undefined) {
      const current = await this.requireService(id);
      if (dto.categoryId !== current.categoryId) {
        if (!(await this.servicesRepository.categoryExists(dto.categoryId))) {
          throw new NotFoundException({ code: 'CATEGORY_NOT_FOUND', message: 'Category not found.' });
        }
        // Checked before anyone is switched, so a clash can't leave members reassigned but unmoved.
        if (await this.servicesRepository.nameTakenInCategory(dto.categoryId, dto.name ?? current.name, id)) {
          throw new ConflictException({
            code: 'SERVICE_NAME_TAKEN',
            message: 'That category already has a service with this name.',
          });
        }
        if (dto.reassignToServiceId !== undefined) {
          await this.requireReplacement(id, dto.reassignToServiceId);
          await this.servicesRepository.reassign(id, dto.reassignToServiceId);
        }
        patch.category_id = dto.categoryId;
        if (dto.sortOrder === undefined) {
          patch.sort_order = (await this.servicesRepository.findMaxSortOrderInCategory(dto.categoryId)) + 1;
        }
      }
    }
    if (dto.name !== undefined) patch.name = dto.name;
    if (dto.isCustom !== undefined) patch.is_custom = dto.isCustom;
    if (dto.sortOrder !== undefined) patch.sort_order = dto.sortOrder;
    if (dto.isActive !== undefined) patch.is_active = dto.isActive;

    const updated = await this.servicesRepository.updateById(id, patch);
    return this.toDto(updated);
  }

  async remove(id: string, reassignTo?: string): Promise<void> {
    await this.requireService(id);
    if (reassignTo !== undefined) {
      await this.requireReplacement(id, reassignTo);
      await this.servicesRepository.reassign(id, reassignTo);
    } else {
      const u = await this.servicesRepository.usage(id);
      if (isInUse(u)) {
        throw new ConflictException({
          code: 'SERVICE_IN_USE',
          message: `This service is in use (${u.memberCount} members, ${u.articleCount} articles, ${u.applicationCount} applications, ${u.peerConnectCount} Peer Connect preferences). Choose a replacement service to switch them to first.`,
        });
      }
    }
    return this.servicesRepository.deleteById(id);
  }

  private async requireService(id: string): Promise<ServiceRow> {
    const row = await this.servicesRepository.findById(id);
    if (!row) throw new NotFoundException({ code: 'SERVICE_NOT_FOUND', message: 'Service not found.' });
    return row;
  }

  private async requireReplacement(id: string, replacementId: string): Promise<void> {
    if (replacementId === id) throw this.servicesRepository.replacementNotFound();
    const replacement = await this.servicesRepository.findById(replacementId);
    if (!replacement || !replacement.isActive) throw this.servicesRepository.replacementNotFound();
  }

  private toDto(row: ServiceRow): ServiceDto {
    return {
      id: row.id,
      categoryId: row.categoryId,
      name: row.name,
      sortOrder: row.sortOrder,
      isCustom: row.isCustom,
      isActive: row.isActive,
    };
  }
}
