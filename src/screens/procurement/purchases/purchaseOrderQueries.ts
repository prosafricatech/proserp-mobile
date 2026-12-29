import { useQuery } from '@tanstack/react-query';
import { ledgersApi, type LedgerGroupOption } from '../../../api/modules/accounts/ledgers/services';
import { stakeholdersApi } from '../../../api/modules/masters/stakeholders/services';
import type { Stakeholder } from '../../../api/modules/masters/types';
import { useAuth } from '../../../auth/AuthProvider';
import { useStakeholderOptionsQuery } from '../../masters/stakeholders/stakeholderQueries';
import { procurementOptionsKey } from '../shared/useProcurementOptions';

type OrgId = number | string | undefined;

// Query keys of the purchase orders slice: ['procurement', organizationId, 'purchaseOrders', ...].
// Every order mutation invalidates `all`, which also refreshes the GRN slice's order keys.
export const purchaseOrderKeys = {
  all: (organizationId: OrgId) => ['procurement', organizationId, 'purchaseOrders'],
  // ProsRqList appends { keyword, filters }.
  list: (organizationId: OrgId) => ['procurement', organizationId, 'purchaseOrders', 'list'],
  details: (organizationId: OrgId, orderId: number) => [
    'procurement',
    organizationId,
    'purchaseOrders',
    'details',
    orderId,
  ],
  edit: (organizationId: OrgId, orderId: number) => [
    'procurement',
    organizationId,
    'purchaseOrders',
    'edit',
    orderId,
  ],
  grnsReport: (organizationId: OrgId, orderId: number) => [
    'procurement',
    organizationId,
    'purchaseOrders',
    'grnsReport',
    orderId,
  ],
  lastPrice: (organizationId: OrgId, params: Record<string, unknown>) => [
    'procurement',
    organizationId,
    'purchaseOrders',
    'lastPrice',
    params,
  ],
};

const NO_STAKEHOLDERS: Stakeholder[] = [];

// Web StakeholderSelectProvider (type 'all'): the shared stakeholder options.
export function useOrderStakeholders() {
  const query = useStakeholderOptionsQuery('all');
  return { stakeholders: query.data ?? NO_STAKEHOLDERS, isLoading: query.isLoading };
}

// Web LedgerSelectProvider: the chart of accounts, filtered per LedgerSelect allowedGroups.
export function useLedgerGroups() {
  const { authOrganization } = useAuth();
  return useQuery<LedgerGroupOption[]>({
    queryKey: ['accounts', authOrganization?.organization.id, 'ledgerOptions'],
    queryFn: () => ledgersApi.options(),
  });
}

// GET /stakeholders/{id}/ledgers also returns each ledger's currency, which locks the order
// currency (web PurchaseOrderDialogForm stakeholderPayableLedgers).
export type StakeholderLedger = {
  id: number;
  name: string;
  currency_id?: number | null;
  currency?: { id?: number | null } | null;
};

export function useStakeholderLedgers(stakeholderId: number | null) {
  const { authOrganization } = useAuth();
  return useQuery({
    queryKey: [
      ...procurementOptionsKey(authOrganization?.organization.id, 'stakeholderLedgers'),
      stakeholderId,
    ],
    queryFn: async () =>
      (await stakeholdersApi.ledgers({
        stakeholder_id: stakeholderId!,
        type: 'all',
      })) as StakeholderLedger[],
    enabled: !!stakeholderId,
  });
}
