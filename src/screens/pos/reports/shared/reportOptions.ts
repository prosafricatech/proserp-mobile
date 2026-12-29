import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { extractLedgers, ledgersApi } from '../../../../api/modules/accounts/ledgers/services';
import { costCentersApi } from '../../../../api/modules/masters/costCenters/services';
import { posSalesApi } from '../../../../api/modules/pos/sales/services';
import { requisitionsApi } from '../../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../../auth/AuthProvider';
import type { CostCenterOption } from '../../../../components/form/CostCenterMultiSelect';
import { useStakeholderOptionsQuery } from '../../../masters/stakeholders/stakeholderQueries';
import type { MultiOption } from '../../../../components/form/MultiSelect';

// Option lists of the POS report filters. Web reads them from providers and selectors
// (StakeholderSelectProvider, LedgerSelectProvider, UsersSelector, ProductSelect and the
// ['salesPerson'] query).

const useOrganizationId = () => useAuth().authOrganization?.organization.id;

// Web query ['salesPerson'] → posServices.getSalesPerson. Same key as the proforma screens.
export function useSalesPeople() {
  const organizationId = useOrganizationId();
  const query = useQuery({
    queryKey: ['pos', organizationId, 'salesPeople'],
    queryFn: async () => {
      const data = await posSalesApi.salesPeople();
      return Array.isArray(data) ? (data as string[]) : [];
    },
  });
  const options = useMemo<MultiOption<string>[]>(
    () => (query.data ?? []).map((name) => ({ value: name, label: name })),
    [query.data]
  );
  return { options, isLoading: query.isLoading };
}

// Web StakeholderSelector with StakeholderSelectProvider (type 'all'): "name (phone)".
export function useStakeholderOptions() {
  const query = useStakeholderOptionsQuery('all');
  const options = useMemo<MultiOption<number>[]>(
    () =>
      (query.data ?? []).map((stakeholder) => ({
        value: Number(stakeholder.id),
        label: `${stakeholder.name}${stakeholder.phone ? ` (${stakeholder.phone})` : ''}`,
        chipLabel: stakeholder.name,
      })),
    [query.data]
  );
  return { options, isLoading: query.isLoading };
}

// Web UsersSelector: the organization's users (query ["users", organizationId]).
export function useOrganizationUserOptions() {
  const organizationId = useOrganizationId();
  const query = useQuery({
    queryKey: ['pos', organizationId, 'organizationUsers'],
    queryFn: () => costCentersApi.organizationUsers(organizationId as number | string),
    enabled: !!organizationId,
  });
  const options = useMemo<MultiOption<number>[]>(() => {
    // Web drops duplicate users (same id) from the list.
    const seen = new Set<number>();
    return (query.data ?? [])
      .filter((user) => !seen.has(Number(user.id)) && !!seen.add(Number(user.id)))
      .map((user) => ({ value: Number(user.id), label: user.name }));
  }, [query.data]);
  return { options, isLoading: query.isLoading };
}

// Web ProductSelect (ProductsSelectProvider → /product_options): "Name (Type)".
export function useProductOptions() {
  const organizationId = useOrganizationId();
  const query = useQuery({
    queryKey: ['pos', organizationId, 'productOptions'],
    queryFn: requisitionsApi.productOptions,
  });
  const options = useMemo<MultiOption<number>[]>(
    () =>
      (query.data ?? []).map((product) => ({
        value: Number(product.id),
        label: product.type ? `${product.name} (${product.type})` : product.name,
      })),
    [query.data]
  );
  return { options, isLoading: query.isLoading };
}

// Web LedgerSelect with allowedGroups (LedgerSelectProvider → /accounts/ledgerOptions). Same key
// as the other screens that list ledger options.
export function useLedgerOptions(allowedGroups: string[]) {
  const organizationId = useOrganizationId();
  const query = useQuery({
    queryKey: ['accounts', organizationId, 'ledgerOptions'],
    queryFn: () => ledgersApi.options(),
  });
  const groupsKey = allowedGroups.join('|');
  const options = useMemo<MultiOption<number>[]>(
    () =>
      extractLedgers(query.data, { allowedGroups: groupsKey.split('|') }).map((ledger) => ({
        value: Number(ledger.id),
        label: ledger.name,
      })),
    [query.data, groupsKey]
  );
  return { options, isLoading: query.isLoading };
}

// The user's cost centers (web authOrganization.costCenters).
export function useUserCostCenters(): CostCenterOption[] {
  const { authOrganization } = useAuth();
  return useMemo(
    () => (authOrganization?.costCenters as CostCenterOption[] | undefined) ?? [],
    [authOrganization?.costCenters]
  );
}
