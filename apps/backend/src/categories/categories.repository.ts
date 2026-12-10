import { ConflictException, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../auth/supabase.service';
import type { Database } from '../supabase/database.types';

export type CategoryInsert = Database['public']['Tables']['categories']['Insert'];
export type CategoryUpdate = Database['public']['Tables']['categories']['Update'];
export type ServiceLineInsert = Database['public']['Tables']['service_lines']['Insert'];
export type ServiceLineUpdate = Database['public']['Tables']['service_lines']['Update'];

// Postgres error codes the taxonomy writes translate into 409s.
const UNIQUE_VIOLATION = '23505';
const FOREIGN_KEY_VIOLATION = '23503';
const pgCode = (error: unknown): string | undefined => (error as { code?: string } | null)?.code;

const CATEGORY_COLUMNS = [
  'id',
  'name',
  'sortOrder:sort_order',
  'imageUrl:image_url',
  'isActive:is_active',
  'serviceLineId:service_line_id',
] as const;
const SERVICE_LINE_COLUMNS = ['id', 'name', 'sortOrder:sort_order', 'isActive:is_active'] as const;
const SERVICE_COLUMNS = [
  'id',
  'categoryId:category_id',
  'name',
  'sortOrder:sort_order',
  'isCustom:is_custom',
  'isActive:is_active',
] as const;

export interface CategoryRow {
  id: string;
  name: string;
  sortOrder: number;
  imageUrl: string | null;
  isActive: boolean;
  serviceLineId: string;
}

export interface ServiceLineRow {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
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
export class CategoriesRepository {
  constructor(private readonly supabase: SupabaseService) {}

  private categories() {
    return this.supabase.db.from('categories');
  }

  private services() {
    return this.supabase.db.from('services');
  }

  private serviceLines() {
    return this.supabase.db.from('service_lines');
  }

  async findServiceLines(activeOnly: boolean): Promise<ServiceLineRow[]> {
    let query = this.serviceLines().select(SERVICE_LINE_COLUMNS.join(', ')).order('sort_order');
    if (activeOnly) query = query.eq('is_active', true);
    const { data, error } = await query;
    if (error) throw new InternalServerErrorException('Failed to load service lines.');
    return (data ?? []) as unknown as ServiceLineRow[];
  }

  async findServiceLineIdByName(name: string): Promise<string | null> {
    const { data, error } = await this.serviceLines().select('id').eq('name', name).maybeSingle();
    if (error) throw new InternalServerErrorException('Failed to load service lines.');
    return (data?.id as string | undefined) ?? null;
  }

  async findServiceLineById(id: string): Promise<ServiceLineRow | null> {
    const { data, error } = await this.serviceLines()
      .select(SERVICE_LINE_COLUMNS.join(', '))
      .eq('id', id)
      .maybeSingle();
    if (error) throw new InternalServerErrorException('Failed to load service lines.');
    return (data as unknown as ServiceLineRow | null) ?? null;
  }

  async findMaxServiceLineSortOrder(): Promise<number> {
    const { data, error } = await this.serviceLines()
      .select('sort_order')
      .order('sort_order', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new InternalServerErrorException('Failed to load service lines.');
    return (data?.sort_order as number | undefined) ?? 0;
  }

  async insertServiceLine(row: ServiceLineInsert): Promise<ServiceLineRow> {
    const { data, error } = await this.serviceLines().insert(row).select(SERVICE_LINE_COLUMNS.join(', ')).single();
    if (pgCode(error) === UNIQUE_VIOLATION) throw this.serviceLineNameTaken();
    if (error || !data) throw new InternalServerErrorException('Failed to create service line.');
    return data as unknown as ServiceLineRow;
  }

  async updateServiceLineById(id: string, patch: ServiceLineUpdate): Promise<ServiceLineRow> {
    const { data, error } = await this.serviceLines()
      .update(patch)
      .eq('id', id)
      .select(SERVICE_LINE_COLUMNS.join(', '))
      .maybeSingle();
    if (pgCode(error) === UNIQUE_VIOLATION) throw this.serviceLineNameTaken();
    if (error) throw new InternalServerErrorException('Failed to update service line.');
    if (!data) throw new NotFoundException({ code: 'SERVICE_LINE_NOT_FOUND', message: 'Service line not found.' });
    return data as unknown as ServiceLineRow;
  }

  async deleteServiceLineById(id: string): Promise<void> {
    const { data, error } = await this.serviceLines().delete().eq('id', id).select('id').maybeSingle();
    if (error) {
      if (pgCode(error) === FOREIGN_KEY_VIOLATION) {
        throw new ConflictException({
          code: 'SERVICE_LINE_NOT_EMPTY',
          message: 'Cannot delete a service line that still has categories. Delete or move its categories first.',
        });
      }
      throw new InternalServerErrorException('Failed to delete service line.');
    }
    if (!data) throw new NotFoundException({ code: 'SERVICE_LINE_NOT_FOUND', message: 'Service line not found.' });
  }

  private serviceLineNameTaken(): ConflictException {
    return new ConflictException({
      code: 'SERVICE_LINE_NAME_TAKEN',
      message: 'A service line with this name already exists.',
    });
  }

  private categoryNameTaken(): ConflictException {
    return new ConflictException({ code: 'CATEGORY_NAME_TAKEN', message: 'A category with this name already exists.' });
  }

  async serviceLineExists(id: string): Promise<boolean> {
    const { data, error } = await this.serviceLines().select('id').eq('id', id).maybeSingle();
    if (error) throw new InternalServerErrorException('Failed to load service lines.');
    return !!data;
  }

  async findAllActiveWithServices(): Promise<(CategoryRow & { services: ServiceRow[] })[]> {
    const [{ data: categories, error: catError }, { data: services, error: svcError }] = await Promise.all([
      this.categories().select(CATEGORY_COLUMNS.join(', ')).eq('is_active', true).order('sort_order'),
      this.services().select(SERVICE_COLUMNS.join(', ')).eq('is_active', true).order('sort_order'),
    ]);
    if (catError || svcError) throw new InternalServerErrorException('Failed to load categories.');
    return this.attachServices(categories as unknown as CategoryRow[], services as unknown as ServiceRow[]);
  }

  async findAllWithServices(): Promise<(CategoryRow & { services: ServiceRow[] })[]> {
    const [{ data: categories, error: catError }, { data: services, error: svcError }] = await Promise.all([
      this.categories().select(CATEGORY_COLUMNS.join(', ')).order('sort_order'),
      this.services().select(SERVICE_COLUMNS.join(', ')).order('sort_order'),
    ]);
    if (catError || svcError) throw new InternalServerErrorException('Failed to load categories.');
    return this.attachServices(categories as unknown as CategoryRow[], services as unknown as ServiceRow[]);
  }

  async findServicesByCategoryId(categoryId: string): Promise<ServiceRow[]> {
    const { data, error } = await this.services()
      .select(SERVICE_COLUMNS.join(', '))
      .eq('category_id', categoryId)
      .order('sort_order');
    if (error) throw new InternalServerErrorException('Failed to load services.');
    return (data ?? []) as unknown as ServiceRow[];
  }

  private attachServices(
    categories: CategoryRow[],
    services: ServiceRow[]
  ): (CategoryRow & { services: ServiceRow[] })[] {
    const byCategory = new Map<string, ServiceRow[]>();
    for (const s of services) {
      const list = byCategory.get(s.categoryId) ?? [];
      list.push(s);
      byCategory.set(s.categoryId, list);
    }
    return categories.map((c) => ({ ...c, services: byCategory.get(c.id) ?? [] }));
  }

  async findMaxSortOrder(): Promise<number> {
    const { data, error } = await this.categories()
      .select('sort_order')
      .order('sort_order', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new InternalServerErrorException('Failed to load categories.');
    return (data?.sort_order as number | undefined) ?? 0;
  }

  async insert(row: CategoryInsert): Promise<CategoryRow> {
    const { data: inserted, error } = await this.categories().insert(row).select(CATEGORY_COLUMNS.join(', ')).single();
    if (pgCode(error) === UNIQUE_VIOLATION) throw this.categoryNameTaken();
    if (error || !inserted) throw new InternalServerErrorException('Failed to create category.');
    return inserted as unknown as CategoryRow;
  }

  async updateById(id: string, patch: CategoryUpdate): Promise<CategoryRow> {
    const { data: updated, error } = await this.categories()
      .update(patch)
      .eq('id', id)
      .select(CATEGORY_COLUMNS.join(', '))
      .maybeSingle();
    if (pgCode(error) === UNIQUE_VIOLATION) throw this.categoryNameTaken();
    if (error) throw new InternalServerErrorException('Failed to update category.');
    if (!updated) throw new NotFoundException({ code: 'CATEGORY_NOT_FOUND', message: 'Category not found.' });
    return updated as unknown as CategoryRow;
  }

  async deleteById(id: string): Promise<void> {
    const { data, error } = await this.categories().delete().eq('id', id).select('id').maybeSingle();
    if (error) {
      if (pgCode(error) === FOREIGN_KEY_VIOLATION) {
        throw new ConflictException({
          code: 'CATEGORY_NOT_EMPTY',
          message: 'Cannot delete a category that still has services. Delete or move its services first.',
        });
      }
      throw new InternalServerErrorException('Failed to delete category.');
    }
    if (!data) throw new NotFoundException({ code: 'CATEGORY_NOT_FOUND', message: 'Category not found.' });
  }
}
