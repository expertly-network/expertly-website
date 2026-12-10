import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../auth/supabase.service';
import type { Database } from '../supabase/database.types';

export type ServiceInsert = Database['public']['Tables']['services']['Insert'];
export type ServiceUpdate = Database['public']['Tables']['services']['Update'];

const SERVICE_COLUMNS = [
  'id',
  'categoryId:category_id',
  'name',
  'sortOrder:sort_order',
  'isCustom:is_custom',
  'isActive:is_active',
] as const;

/** admin_service_usage()'s JSON, as returned by Postgres. */
export interface ServiceUsageRow {
  memberCount: number;
  members: { memberId: string; name: string; slug: string }[];
  articleCount: number;
  applicationCount: number;
  peerConnectCount: number;
  consultationCount: number;
}

/** admin_reassign_service()'s JSON: how many rows of each kind were switched. */
export interface ReassignCounts {
  members: number;
  articles: number;
  applications: number;
  peerConnect: number;
  consultations: number;
}

export interface ServiceRow {
  id: string;
  categoryId: string;
  name: string;
  sortOrder: number;
  isCustom: boolean;
  isActive: boolean;
}

@Injectable()
export class ServicesRepository {
  constructor(private readonly supabase: SupabaseService) {}

  private services() {
    return this.supabase.db.from('services');
  }

  async findById(id: string): Promise<ServiceRow | null> {
    const { data, error } = await this.services().select(SERVICE_COLUMNS.join(', ')).eq('id', id).maybeSingle();
    if (error) throw new InternalServerErrorException('Failed to load services.');
    return (data as unknown as ServiceRow | null) ?? null;
  }

  async categoryExists(categoryId: string): Promise<boolean> {
    const { data, error } = await this.supabase.db.from('categories').select('id').eq('id', categoryId).maybeSingle();
    if (error) throw new InternalServerErrorException('Failed to load categories.');
    return !!data;
  }

  /** Another service in `categoryId` with this exact name (the DB's unique key), if any. */
  async nameTakenInCategory(categoryId: string, name: string, exceptId: string): Promise<boolean> {
    const { data, error } = await this.services()
      .select('id')
      .eq('category_id', categoryId)
      .eq('name', name)
      .neq('id', exceptId)
      .limit(1);
    if (error) throw new InternalServerErrorException('Failed to load services.');
    return (data ?? []).length > 0;
  }

  async usage(id: string): Promise<ServiceUsageRow> {
    const { data, error } = await this.supabase.db.rpc('admin_service_usage', { p_service_id: id });
    if (error || !data) throw new InternalServerErrorException('Failed to load service usage.');
    return data as unknown as ServiceUsageRow;
  }

  async reassign(from: string, to: string): Promise<ReassignCounts> {
    const { data, error } = await this.supabase.db.rpc('admin_reassign_service', { p_from: from, p_to: to });
    if (error) {
      const message = (error as { message?: string }).message ?? '';
      if (message.includes('REASSIGN_TARGET_NOT_FOUND')) throw this.replacementNotFound();
      if (message.includes('SERVICE_NOT_FOUND')) {
        throw new NotFoundException({ code: 'SERVICE_NOT_FOUND', message: 'Service not found.' });
      }
      throw new InternalServerErrorException('Failed to switch this service’s members.');
    }
    return data as unknown as ReassignCounts;
  }

  replacementNotFound(): BadRequestException {
    return new BadRequestException({
      code: 'REASSIGN_TARGET_INVALID',
      message: 'Choose an active replacement service other than this one.',
    });
  }

  async findMaxSortOrderInCategory(categoryId: string): Promise<number> {
    const { data, error } = await this.services()
      .select('sort_order')
      .eq('category_id', categoryId)
      .order('sort_order', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new InternalServerErrorException('Failed to load services.');
    return (data?.sort_order as number | undefined) ?? 0;
  }

  async insert(row: ServiceInsert): Promise<ServiceRow> {
    const { data: inserted, error } = await this.services().insert(row).select(SERVICE_COLUMNS.join(', ')).single();
    const code = (error as { code?: string } | null)?.code;
    if (code === '23505') throw this.nameTaken();
    if (code === '23503') throw new NotFoundException({ code: 'CATEGORY_NOT_FOUND', message: 'Category not found.' });
    if (error || !inserted) throw new InternalServerErrorException('Failed to create service.');
    return inserted as unknown as ServiceRow;
  }

  async updateById(id: string, patch: ServiceUpdate): Promise<ServiceRow> {
    const { data: updated, error } = await this.services()
      .update(patch)
      .eq('id', id)
      .select(SERVICE_COLUMNS.join(', '))
      .maybeSingle();
    if ((error as { code?: string } | null)?.code === '23505') throw this.nameTaken();
    if (error) throw new InternalServerErrorException('Failed to update service.');
    if (!updated) throw new NotFoundException({ code: 'SERVICE_NOT_FOUND', message: 'Service not found.' });
    return updated as unknown as ServiceRow;
  }

  async deleteById(id: string): Promise<void> {
    const { data, error } = await this.services().delete().eq('id', id).select('id').maybeSingle();
    if (error) {
      if ((error as { code?: string }).code === '23503') {
        throw new ConflictException({
          code: 'SERVICE_IN_USE',
          message: 'Cannot delete a service that members have selected. Deactivate it instead.',
        });
      }
      throw new InternalServerErrorException('Failed to delete service.');
    }
    if (!data) throw new NotFoundException({ code: 'SERVICE_NOT_FOUND', message: 'Service not found.' });
  }

  private nameTaken(): ConflictException {
    return new ConflictException({
      code: 'SERVICE_NAME_TAKEN',
      message: 'This category already has a service with this name.',
    });
  }
}
