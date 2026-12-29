import type { QueryClient } from '@tanstack/react-query';
import { procurementOptionsKey } from '../../shared/useProcurementOptions';
import { productKeys } from '../productsShared';

type OrganizationId = number | string | undefined;

// After any photo change web refreshes ['productPhotos', id], ['productOptions'] (meant for the
// product pickers, whose thumbnail is the main photo) and ['products'] (the list avatar).
export function invalidateProductPhotos(
  queryClient: QueryClient,
  organizationId: OrganizationId,
  productId: number
) {
  void queryClient.invalidateQueries({ queryKey: productKeys.photos(organizationId, productId) });
  void queryClient.invalidateQueries({
    queryKey: procurementOptionsKey(organizationId, 'products'),
  });
  void queryClient.invalidateQueries({ queryKey: productKeys.list(organizationId) });
}
