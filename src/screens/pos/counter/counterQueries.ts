import { useQuery } from '@tanstack/react-query';
import { posCounterApi } from '../../../api/modules/pos/counter/services';
import { posSalesApi } from '../../../api/modules/pos/sales/services';
import { useAuth } from '../../../auth/AuthProvider';

type Id = number | string | undefined;

// Query keys of the sales counter: ['pos', organizationId, '<resource>', ...params].
export const counterKeys = {
  // Web ['counterSales', …]: every counter's paginated sales list. Invalidate this prefix
  // whenever a sale changes.
  counterSales: (organizationId: Id) => ['pos', organizationId, 'counterSales'],
  // Web ['sale', { id }] → posServices.saleDetails.
  sale: (organizationId: Id, saleId: Id) => ['pos', organizationId, 'sale', saleId],
  // Web ['SaleReceipts', { saleId }] → posServices.saleReceipts.
  saleReceipts: (organizationId: Id, saleId: Id) => ['pos', organizationId, 'saleReceipts', saleId],
};

// Web's dialogs refetch the sale every time they open (react-query staleTime 0), so a document,
// receipt or edit form always starts from the latest state of the sale.
export function useSaleDetails(saleId: number | undefined) {
  const { authOrganization } = useAuth();
  return useQuery({
    queryKey: counterKeys.sale(authOrganization?.organization.id, saleId),
    queryFn: () => posSalesApi.show(Number(saleId)),
    enabled: saleId !== undefined,
    staleTime: 0,
  });
}

// The receipts behind the order statement; web only loads them while the statement is shown.
export function useSaleReceipts(saleId: number | undefined, enabled: boolean) {
  const { authOrganization } = useAuth();
  return useQuery({
    queryKey: counterKeys.saleReceipts(authOrganization?.organization.id, saleId),
    queryFn: () => posCounterApi.saleReceipts(Number(saleId)),
    enabled: enabled && saleId !== undefined,
  });
}
