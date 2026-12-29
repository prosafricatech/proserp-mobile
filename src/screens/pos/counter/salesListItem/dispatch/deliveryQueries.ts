import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../../../../auth/AuthProvider';
import { counterKeys } from '../../counterQueries';

type OrganizationId = string | number | undefined;

// Query keys of the dispatch tab. Web: ['saleDeliveryNotes', { saleId }],
// ['deliveryNotes' | 'deliveryNote', { id }], ['saleDispatchReport', { saleId }] and
// ['address']. The sale invoice form shares saleDeliveryNotes. The sale itself and the
// counter's sales list use the counter's keys (counterKeys).
export const deliveryKeys = {
  saleDeliveryNotes: (organizationId: OrganizationId, saleId: number) => [
    'pos',
    organizationId,
    'saleDeliveryNotes',
    saleId,
  ],
  deliveryNote: (organizationId: OrganizationId, id: number) => [
    'pos',
    organizationId,
    'deliveryNote',
    id,
  ],
  saleDispatchReport: (organizationId: OrganizationId, saleId: number) => [
    'pos',
    organizationId,
    'saleDispatchReport',
    saleId,
  ],
  addresses: (organizationId: OrganizationId) => ['pos', organizationId, 'deliveryAddresses'],
  productBalances: (organizationId: OrganizationId, params: Record<string, unknown>) => [
    'pos',
    organizationId,
    'productBalances',
    params,
  ],
};

// Web SalesDispatchForm / SaleDeliveryNotesItemAction invalidate ['counterSales'] and
// ['saleDeliveryNotes']; the sale, its dispatch report and the edited note change too.
export function useInvalidateDispatches() {
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  return (saleId: number, deliveryNoteId?: number) => {
    void queryClient.invalidateQueries({ queryKey: counterKeys.counterSales(organizationId) });
    void queryClient.invalidateQueries({ queryKey: counterKeys.sale(organizationId, saleId) });
    void queryClient.invalidateQueries({
      queryKey: deliveryKeys.saleDeliveryNotes(organizationId, saleId),
    });
    void queryClient.invalidateQueries({
      queryKey: deliveryKeys.saleDispatchReport(organizationId, saleId),
    });
    if (deliveryNoteId !== undefined) {
      void queryClient.invalidateQueries({
        queryKey: deliveryKeys.deliveryNote(organizationId, deliveryNoteId),
      });
    }
  };
}
