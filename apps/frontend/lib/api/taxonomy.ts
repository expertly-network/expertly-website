import { apiFetch } from '@/lib/api/client';
import type {
  AdminServiceLineDto,
  CategoryDto,
  CreateCategoryRequest,
  CreateServiceLineRequest,
  UpdateCategoryRequest,
  UpdateServiceLineRequest,
} from '@shared/category';
import type { CreateServiceRequest, ServiceDto, ServiceUsageDto, UpdateServiceRequest } from '@shared/service';

// 🛡️ manageTaxonomy — admin writes over service lines → categories → services.

const json = (method: 'POST' | 'PATCH', body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

export const createServiceLine = (body: CreateServiceLineRequest) =>
  apiFetch<AdminServiceLineDto>('/admin/service-lines', json('POST', body));
export const updateServiceLine = (id: string, body: UpdateServiceLineRequest) =>
  apiFetch<AdminServiceLineDto>(`/admin/service-lines/${id}`, json('PATCH', body));
export const deleteServiceLine = (id: string) => apiFetch<void>(`/admin/service-lines/${id}`, { method: 'DELETE' });

export const createCategory = (body: CreateCategoryRequest) =>
  apiFetch<CategoryDto>('/admin/categories', json('POST', body));
export const updateCategory = (id: string, body: UpdateCategoryRequest) =>
  apiFetch<CategoryDto>(`/admin/categories/${id}`, json('PATCH', body));
export const deleteCategory = (id: string) => apiFetch<void>(`/admin/categories/${id}`, { method: 'DELETE' });

export const createService = (categoryId: string, body: CreateServiceRequest) =>
  apiFetch<ServiceDto>(`/admin/categories/${categoryId}/services`, json('POST', body));
export const updateService = (id: string, body: UpdateServiceRequest) =>
  apiFetch<ServiceDto>(`/admin/services/${id}`, json('PATCH', body));
/** Who a move or delete would affect. */
export const getServiceUsage = (id: string) => apiFetch<ServiceUsageDto>(`/admin/services/${id}/usage`);
/** `reassignTo` is required when the service is in use: everyone using it is switched there first. */
export const deleteService = (id: string, reassignTo?: string) =>
  apiFetch<void>(`/admin/services/${id}${reassignTo ? `?reassignTo=${encodeURIComponent(reassignTo)}` : ''}`, {
    method: 'DELETE',
  });

// Plain-language copy for the taxonomy's error codes (docs/rest-api.md "Admin CRUD" / "Service lines").
export const TAXONOMY_ERROR_COPY: Readonly<Record<string, string>> = {
  SERVICE_LINE_NAME_TAKEN: 'Another service line already has this name.',
  SERVICE_LINE_NOT_EMPTY:
    'This service line still has categories. Move or delete them first, or turn the line off instead.',
  SERVICE_LINE_PROTECTED: 'New categories default to “Other”, so it can’t be renamed or deleted.',
  SERVICE_LINE_NOT_FOUND: 'This service line no longer exists. Refresh the page.',
  CATEGORY_NAME_TAKEN: 'Another category already has this name.',
  CATEGORY_NOT_EMPTY: 'This category still has services. Delete them first, or turn the category off instead.',
  CATEGORY_NOT_FOUND: 'This category no longer exists. Refresh the page.',
  SERVICE_NAME_TAKEN: 'This category already has a service with this name.',
  SERVICE_IN_USE: 'This service is in use. Choose a replacement service to switch everyone to first.',
  REASSIGN_TARGET_INVALID: 'Choose an active replacement service other than this one.',
  SERVICE_NOT_FOUND: 'This service no longer exists. Refresh the page.',
  PERMISSION_REQUIRED: 'Your admin account doesn’t have permission to manage the taxonomy.',
};
