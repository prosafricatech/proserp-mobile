import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../../../../auth/AuthProvider';
import { counterKeys } from '../../counterQueries';

type OrganizationId = string | number | undefined;

// Query keys of the receipts tab. Web: ['SaleReceipts', { saleId }] (counterKeys.saleReceipts,
// which the sale document's order statement reads too) and ['receipts', { id }].
export const receiptKeys = {
  receipt: (organizationId: OrganizationId, id: number) => ['pos', organizationId, 'receipt', id],
};

// Web SaleReceiptForm / SaleReceiptItemAction invalidate ['SaleReceipts'] and ['counterSales'];
// the sale's receiptable amount changes too.
export function useInvalidateReceipts() {
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  return (saleId: number | undefined) => {
    void queryClient.invalidateQueries({
      queryKey: counterKeys.saleReceipts(organizationId, saleId),
    });
    void queryClient.invalidateQueries({ queryKey: counterKeys.counterSales(organizationId) });
    void queryClient.invalidateQueries({ queryKey: counterKeys.sale(organizationId, saleId) });
  };
}
