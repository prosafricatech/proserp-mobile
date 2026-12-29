import { useQuery } from '@tanstack/react-query';
import { stakeholdersApi } from '../../../../api/modules/masters/stakeholders/services';
import type { Stakeholder } from '../../../../api/modules/masters/types';
import { posSalesApi } from '../../../../api/modules/pos/sales/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { useStakeholderOptionsQuery } from '../../../masters/stakeholders/stakeholderQueries';
import { saleFormKeys, type LedgerOption } from './saleFormTypes';

const NO_STAKEHOLDERS: Stakeholder[] = [];
const NO_LEDGERS: LedgerOption[] = [];
const NO_PEOPLE: string[] = [];

// Web StakeholderSelectProvider (type 'all'), the client picker's options.
export function useSaleStakeholders() {
  return useStakeholderOptionsQuery('all').data ?? NO_STAKEHOLDERS;
}

// SaleTopInformation ['salesPerson']: names already used on sales (free-solo suggestions).
export function useSalesPeople() {
  const { authOrganization } = useAuth();
  const query = useQuery({
    queryKey: saleFormKeys.salesPeople(authOrganization?.organization.id),
    queryFn: async () => {
      const data = await posSalesApi.salesPeople();
      return Array.isArray(data)
        ? data.filter((name): name is string => typeof name === 'string' && name !== '')
        : NO_PEOPLE;
    },
  });
  return { salesPeople: query.data ?? NO_PEOPLE, isLoading: query.isLoading };
}

// SaleDialogForm ['stakeholderReceivableLedgers']: every ledger of the client (type 'all'),
// offered as the account of an "On Account" sale. Web skips it while only major info is editable.
export function useReceivableLedgers(stakeholderId: number | null, enabled: boolean) {
  const { authOrganization } = useAuth();
  const query = useQuery({
    queryKey: saleFormKeys.receivableLedgers(authOrganization?.organization.id, stakeholderId),
    queryFn: () => stakeholdersApi.ledgers({ stakeholder_id: stakeholderId!, type: 'all' }),
    enabled: enabled && !!stakeholderId,
  });
  return {
    ledgers: stakeholderId ? (query.data ?? NO_LEDGERS) : NO_LEDGERS,
    isLoading: query.isLoading,
  };
}
