import { authedGet } from '@/lib/api/server';
import type { AdminServiceLineDto, CategoryDto } from '@shared/category';

const ERROR_MESSAGE = 'The service taxonomy could not be loaded.';

// Every line / category / service, inactive ones included. Empty when signed out (the page redirects first).
export const getAdminServiceLinesServer = () =>
  authedGet<AdminServiceLineDto[], AdminServiceLineDto[]>('/admin/service-lines', {
    signedOut: [],
    errorMessage: ERROR_MESSAGE,
  });
export const getAdminCategoriesServer = () =>
  authedGet<CategoryDto[], CategoryDto[]>('/admin/categories', { signedOut: [], errorMessage: ERROR_MESSAGE });
