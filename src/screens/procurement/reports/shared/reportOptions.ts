import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { extractLedgers, ledgersApi } from '../../../../api/modules/accounts/ledgers/services';
import { procurementReportsApi } from '../../../../api/modules/procurement/reports/services';
import { useAuth } from '../../../../auth/AuthProvider';
import type { CostCenterOption } from '../../../../components/form/CostCenterMultiSelect';
import { useStakeholderOptionsQuery } from '../../../masters/stakeholders/stakeholderQueries';
import { procurementOptionsKey } from '../../shared/useProcurementOptions';

// Option lists shared by the procurement reports and the consumption form. Web reads them from
// providers (CurrencySelectProvider, StakeholderSelectProvider, LedgerSelectProvider) and
// selectors (StoreSelector, product category options).

// Web StakeholderSelectProvider (type 'all'), labelled like StakeholderSelector: "name (phone)".
export function useReportStakeholders() {
  const query = useStakeholderOptionsQuery('all');
  const options = useMemo(
    () =>
      (query.data ?? []).map((stakeholder) => ({
        id: Number(stakeholder.id),
        label: `${stakeholder.name}${stakeholder.phone ? ` (${stakeholder.phone})` : ''}`,
      })),
    [query.data]
  );
  return { options, isLoading: query.isLoading };
}

// Web productCategoryServices.getCategoryOptions (the reports' category filters).
export function useProductCategoryOptions() {
  const { authOrganization } = useAuth();
  const query = useQuery({
    queryKey: procurementOptionsKey(authOrganization?.organization.id, 'productCategories'),
    queryFn: procurementReportsApi.productCategoryOptions,
  });
  const options = useMemo(
    () => (query.data ?? []).map((category) => ({ id: category.id, label: category.name })),
    [query.data]
  );
  return { options, isLoading: query.isLoading };
}

// Web LedgerSelect with allowedGroups (the consumption line's corresponding ledger).
export function useLedgerChoices(allowedGroups: string[]) {
  const { authOrganization } = useAuth();
  const query = useQuery({
    queryKey: ['accounts', authOrganization?.organization.id, 'ledgerOptions'],
    queryFn: () => ledgersApi.options(),
  });
  const groupsKey = allowedGroups.join('|');
  return useMemo(
    () =>
      extractLedgers(query.data, { allowedGroups: groupsKey.split('|') }).map((ledger) => ({
        id: ledger.id,
        name: ledger.name,
      })),
    [query.data, groupsKey]
  );
}

// The user's cost centers (web authOrganization.costCenters).
export function useUserCostCenters(): CostCenterOption[] {
  const { authOrganization } = useAuth();
  return useMemo(
    () => (authOrganization?.costCenters as CostCenterOption[] | undefined) ?? [],
    [authOrganization?.costCenters]
  );
}

// Web CostCenterSelector without allowSameType: one cost center per type, the first one kept.
export function onePerType<T extends { type?: string | null }>(items: T[]) {
  return items.filter((item, index, all) => all.findIndex((i) => i.type === item.type) === index);
}
