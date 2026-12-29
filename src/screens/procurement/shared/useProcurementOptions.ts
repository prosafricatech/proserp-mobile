import { useQuery } from '@tanstack/react-query';
import {
  requisitionsApi,
  type ProductOption,
} from '../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../auth/AuthProvider';

// Shared option queries for procurement screens (web ProductsSelectProvider / StoreSelector).
// Every procurement form reuses these keys so the option lists are fetched once per org.
export function procurementOptionsKey(organizationId: number | string | undefined, name: string) {
  return ['procurement', organizationId, 'options', name];
}

// Web ProductsSelectProvider: GET /product_options.
export function useProductOptions(enabled = true) {
  const { authOrganization } = useAuth();
  return useQuery({
    queryKey: procurementOptionsKey(authOrganization?.organization.id, 'products'),
    queryFn: requisitionsApi.productOptions,
    enabled,
  });
}

// Web StoreSelector: GET /store_options?mainOnly=true (tree; children are sub-stores).
export function useStoreOptions(enabled = true) {
  const { authOrganization } = useAuth();
  return useQuery({
    queryKey: procurementOptionsKey(authOrganization?.organization.id, 'stores'),
    queryFn: requisitionsApi.storeOptions,
    enabled,
  });
}

// Web ProductSelect option label: "Name (Type)" when showType and a type exist.
export const productOptionLabel = (product: ProductOption, showType = true) =>
  showType && product.type ? `${product.name} (${product.type})` : product.name;
