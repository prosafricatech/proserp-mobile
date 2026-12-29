import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { extractLedgers, ledgersApi } from '../../../api/modules/accounts/ledgers/services';
import { useAuth } from '../../../auth/AuthProvider';
import type { SelectOption } from '../../../components/form/SelectField';

type OrgId = number | string | undefined;

// Query keys of the GRN slice: ['procurement', organizationId, '<resource>', ...params].
export const grnKeys = {
  all: (organizationId: OrgId) => ['procurement', organizationId, 'grns'],
  store: (organizationId: OrgId, storeId: number | undefined) => [
    'procurement',
    organizationId,
    'grns',
    'store',
    storeId,
  ],
  order: (organizationId: OrgId, orderId: number) => [
    'procurement',
    organizationId,
    'grns',
    'order',
    orderId,
  ],
  details: (organizationId: OrgId, grnId: number) => [
    'procurement',
    organizationId,
    'grns',
    'details',
    grnId,
  ],
};

// The order as the receive form and the direct-order bill form read it. Kept under the
// purchaseOrders prefix so every order mutation refreshes them.
export const receivableOrderKey = (organizationId: OrgId, orderId: number) => [
  'procurement',
  organizationId,
  'purchaseOrders',
  'receivable',
  orderId,
];
export const billableOrderKey = (organizationId: OrgId, orderId: number) => [
  'procurement',
  organizationId,
  'purchaseOrders',
  'billable',
  orderId,
];

export const purchaseBillKeys = {
  all: (organizationId: OrgId) => ['procurement', organizationId, 'purchaseBills'],
  details: (organizationId: OrgId, billId: number) => [
    'procurement',
    organizationId,
    'purchaseBills',
    'details',
    billId,
  ],
};

// After receiving, editing or unreceiving a GRN: the orders (status, unbilled amounts),
// every GRN list/detail, and the store stock it moved.
export function useInvalidateReceipts() {
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  return useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: ['procurement', organizationId, 'purchaseOrders'],
    });
    void queryClient.invalidateQueries({ queryKey: grnKeys.all(organizationId) });
    void queryClient.invalidateQueries({ queryKey: ['procurement', organizationId, 'stores'] });
  }, [queryClient, organizationId]);
}

// Web LedgerSelect options (LedgerSelectProvider ungroupedLedgerOptions): every ledger, or only
// those under allowedGroups. Shares the accounts ledger options cache.
export function useLedgerSelectOptions(allowedGroups?: string[]): SelectOption[] {
  const { authOrganization } = useAuth();
  const query = useQuery({
    queryKey: ['accounts', authOrganization?.organization.id, 'ledgerOptions'],
    queryFn: () => ledgersApi.options(),
  });
  const groupsKey = allowedGroups?.join('|') ?? '';

  return useMemo(
    () =>
      extractLedgers(query.data, { allowedGroups: groupsKey ? groupsKey.split('|') : [] }).map(
        (ledger) => ({ value: String(ledger.id), label: ledger.name })
      ),
    [query.data, groupsKey]
  );
}
