import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { PayrollPeriod } from '../../../api/modules/humanResources/payrollPeriods/types';
import { payrollRunsApi } from '../../../api/modules/humanResources/payrollRuns/services';
import type { PayrollRun } from '../../../api/modules/humanResources/payrollRuns/types';
import { SelectInput } from '../../../components/form/SelectField';
import ProsRqList from '../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../components/list/ProsRqList/types';
import { dictionary } from '../../../i18n';
import RequisitionsWaitingForSelector from '../../processApproval/requisitions/RequisitionsWaitingForSelector';
import PayrollRunActionTail from './PayrollRunActionTail';
import { payrollRunKeys, useOrganizationId } from './payrollRunShared';
import PayrollRunsListItem from './PayrollRunsListItem';

const t = dictionary.hr.payrollRuns;

type Filters = {
  payroll_period_id: string;
  next_approval_role_id: number | null;
};
const emptyFilters: Filters = { payroll_period_id: '', next_approval_role_id: null };

export type PayrollRunsProps = {
  defaultStatus?: string;
  title?: string;
  // Mobile route param standing in for web's ?payroll_period_id= query string.
  payrollPeriodId?: number | string | null;
};

// Port of live-repo humanResources/payrollRuns/PayrollRuns.tsx (web route
// /humanResources/payroll-runs). Web's PeriodContext only fed the selected period down the
// tree; mobile passes it as a prop.
export function PayrollRuns({ defaultStatus, title, payrollPeriodId }: PayrollRunsProps) {
  const orgId = useOrganizationId();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [selectedPayrollPeriod, setSelectedPayrollPeriod] = useState<PayrollPeriod | null>(null);

  // ---- Payroll periods for the picker ----
  const periodsQuery = useQuery({
    queryKey: payrollRunKeys.periods(orgId),
    queryFn: () => payrollRunsApi.periods({ page: 1, limit: 200 }),
  });
  const payrollPeriods = useMemo(() => periodsQuery.data?.data || [], [periodsQuery.data]);
  const periodWithMonthNames = useMemo(
    () => payrollPeriods.map((period) => ({ ...period, monthName: t.months[period.month - 1] })),
    [payrollPeriods]
  );
  const periodOptions = useMemo(
    () => [
      { value: '', label: dictionary.processApproval.processTypes.all },
      ...periodWithMonthNames.map((option) => ({
        value: String(option.id),
        label: `${option.year} - ${option.monthName || option.month}${
          option.status ? ` (${option.status})` : ''
        }`,
      })),
    ],
    [periodWithMonthNames]
  );

  // Preselect the period passed in (web reads ?payroll_period_id once periods load).
  const [initialApplied, setInitialApplied] = useState(false);
  if (!initialApplied && payrollPeriodId && payrollPeriods.length) {
    setInitialApplied(true);
    const found = payrollPeriods.find((period) => String(period.id) === String(payrollPeriodId));
    if (found) {
      setSelectedPayrollPeriod(found);
      setFilters((state) => ({ ...state, payroll_period_id: String(found.id) }));
    }
  }

  const handlePeriodChange = (value: string) => {
    const next = payrollPeriods.find((period) => String(period.id) === value) || null;
    setSelectedPayrollPeriod(next);
    setFilters((state) => ({ ...state, payroll_period_id: next?.id ? String(next.id) : '' }));
  };

  const fetchPage = (params: ProsRqPageRequest<Filters>) =>
    payrollRunsApi.list({
      page: params.page,
      limit: params.limit,
      keyword: params.keyword,
      payroll_period_id: params.payroll_period_id,
      next_approval_role_id: params.next_approval_role_id,
      ...(defaultStatus ? { status: defaultStatus } : {}),
    });

  return (
    <ProsRqList<PayrollRun, Filters>
      title={title ?? (defaultStatus ? t.list.approvedTitle : t.list.title)}
      queryKey={[...payrollRunKeys.list(orgId), { defaultStatus }]}
      fetchPage={fetchPage}
      filters={filters}
      emptyFilters={emptyFilters}
      onFiltersChange={setFilters}
      actionTail={<PayrollRunActionTail payrollPeriod={selectedPayrollPeriod} />}
      toolbar={
        <View style={styles.toolbar}>
          <SelectInput
            label={t.list.payrollPeriod}
            options={periodOptions}
            value={filters.payroll_period_id}
            onChange={(option) => handlePeriodChange(option.value)}
          />
          <RequisitionsWaitingForSelector
            value={filters.next_approval_role_id}
            onChange={(next_approval_role_id) =>
              setFilters((state) => ({ ...state, next_approval_role_id }))
            }
          />
        </View>
      }
      renderItem={(payrollRun) => (
        <PayrollRunsListItem
          payrollRun={payrollRun}
          selectedPayrollPeriod={selectedPayrollPeriod}
        />
      )}
      keyExtractor={(payrollRun) => String(payrollRun.id)}
      pageSize={20}
    />
  );
}

// Web route /humanResources/payroll-approvals: every submitted run and every run past
// approval, across periods. Web hardcodes the English title 'Payroll Approvals'; mobile reads it
// from the dictionary.
export function PayrollApprovals() {
  return (
    <PayrollRuns
      defaultStatus="submitted,approved,completed,posted,partially_paid,paid"
      title={t.list.approvalsTitle}
    />
  );
}

export default PayrollRuns;

const styles = StyleSheet.create({
  toolbar: { gap: 12 },
});
