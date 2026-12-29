// Port of live-repo humanResources/payrollPeriods/PayrollPeriods.tsx — the screen behind both
// web routes /humanResources/payroll-periods and /humanResources/payroll.
import React, { useState } from 'react';
import { payrollPeriodsApi } from '../../../api/modules/humanResources/payrollPeriods/services';
import type { PayrollPeriod } from '../../../api/modules/humanResources/payrollPeriods/types';
import { useAuth } from '../../../auth/AuthProvider';
import ProsRqList from '../../../components/list/ProsRqList';
import { dictionary } from '../../../i18n';
import PayrollPeriodActionTail from './PayrollPeriodActionTail';
import PayrollPeriodsListItem from './PayrollPeriodsListItem';
import { periodQueryKey } from './periodUtils';

type Filters = Record<string, never>;
const emptyFilters: Filters = {};

// Mobile: web wraps the list in LedgerSelectProvider/LedgerGroupProvider for the ledger pickers
// further down; mobile pickers load their ledgers through useLedgerOptions instead.
// Web pre-fills the keyword from the URL (?keyword / global search); mobile routes carry no
// keyword, so the search starts empty.
export function PayrollPeriods() {
  const { authOrganization } = useAuth();
  const [filters, setFilters] = useState<Filters>(emptyFilters);

  return (
    <ProsRqList<PayrollPeriod, Filters>
      title={dictionary.hr.payrollPeriods.list.title}
      queryKey={[...periodQueryKey(authOrganization?.organization.id), 'list']}
      fetchPage={payrollPeriodsApi.list}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      actionTail={<PayrollPeriodActionTail />}
      renderItem={(payrollPeriod) => <PayrollPeriodsListItem payrollPeriod={payrollPeriod} />}
      keyExtractor={(payrollPeriod) => String(payrollPeriod.id)}
      pageSize={20}
    />
  );
}

export default PayrollPeriods;
