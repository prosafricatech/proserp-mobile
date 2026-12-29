import { useQuery } from '@tanstack/react-query';
import { productCategoriesApi } from '../../../api/modules/procurement/productCategories/services';
import { useAuth } from '../../../auth/AuthProvider';

type OrganizationId = number | string | undefined;

// Query keys for the product category screens and pickers.
export const productCategoryKeys = {
  all: (organizationId: OrganizationId) => ['procurement', organizationId, 'productCategories'],
  list: (organizationId: OrganizationId) => [
    'procurement',
    organizationId,
    'productCategories',
    'list',
  ],
  // Web query key 'productCategoryOptions' (GET /product_category_options).
  options: (organizationId: OrganizationId) => [
    'procurement',
    organizationId,
    'productCategories',
    'options',
  ],
};

// Web: useQuery(['productCategoryOptions'], productCategoryServices.getCategoryOptions).
export function useProductCategoryOptions() {
  const { authOrganization } = useAuth();
  return useQuery({
    queryKey: productCategoryKeys.options(authOrganization?.organization.id),
    queryFn: productCategoriesApi.options,
  });
}
