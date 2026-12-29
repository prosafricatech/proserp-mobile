import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useCallback, useMemo, useState } from 'react';
import { Portal, Snackbar } from 'react-native-paper';
import { extractLedgers, ledgersApi } from '../../../api/modules/accounts/ledgers/services';
import type { PayrollPeriod } from '../../../api/modules/humanResources/payrollPeriods/types';
import type { PayrollPreviewResponse } from '../../../api/modules/humanResources/payrollRuns/services';
import type { PayrollRun } from '../../../api/modules/humanResources/payrollRuns/types';
import { useAuth } from '../../../auth/AuthProvider';
import type { SelectOption } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';
import { getPayslipCalculations, type PayslipComputed } from './payslipCalculations';

// Shared plumbing for the payroll run screens: query keys (web keys 'payrollRuns',
// 'payrollRunsForPeriod', 'payrollRunDetails', …, scoped to the organization), snackbar
// feedback, ledger pickers and the salary-sheet rows web builds from a run preview.

// ---- Query keys ----
type OrgId = string | number | undefined;

export const payrollRunKeys = {
  all: (orgId?: OrgId) => ['humanResources', orgId, 'payrollRuns'] as const,
  // web ['payrollRuns'] (JumboRqList)
  list: (orgId?: OrgId) => ['humanResources', orgId, 'payrollRuns', 'list'] as const,
  // web ['payrollRunsForPeriod', String(periodId)]
  forPeriod: (orgId?: OrgId, periodId?: number | string | null) =>
    ['humanResources', orgId, 'payrollRuns', 'forPeriod', String(periodId)] as const,
  // web ['payrollRunDetails', id] / ['showPayrollRun', id]
  detail: (orgId: OrgId, id: number) =>
    ['humanResources', orgId, 'payrollRuns', 'detail', id] as const,
  // web ['previewPayrollRunEmployees', id]
  preview: (orgId: OrgId, id: number) =>
    ['humanResources', orgId, 'payrollRuns', 'preview', id] as const,
  payments: (orgId: OrgId, id: number) =>
    ['humanResources', orgId, 'payrollRuns', 'payments', id] as const,
  paymentDetail: (orgId: OrgId, id: number, paymentId: number | null) =>
    ['humanResources', orgId, 'payrollRuns', 'paymentDetail', id, paymentId] as const,
  payBalances: (orgId: OrgId, id: number) =>
    ['humanResources', orgId, 'payrollRuns', 'payBalances', id] as const,
  payableSummary: (orgId: OrgId, id: number) =>
    ['humanResources', orgId, 'payrollRuns', 'payableSummary', id] as const,
  payslips: (orgId: OrgId, id: number) =>
    ['humanResources', orgId, 'payrollRuns', 'payslips', id] as const,
  periods: (orgId?: OrgId) => ['humanResources', orgId, 'payrollRuns', 'periodOptions'] as const,
};

// web ['payrollPeriods'] (the payroll periods list and its runs tab)
export const payrollPeriodsKey = (orgId?: OrgId) =>
  ['humanResources', orgId, 'payrollPeriods'] as const;

export function useOrganizationId() {
  const { authOrganization } = useAuth();
  return authOrganization?.organization.id;
}

// web invalidatePayrollRunQueries(): list, the run's period list, the run itself and its
// preview.
export function useInvalidatePayrollRun() {
  const queryClient = useQueryClient();
  const orgId = useOrganizationId();
  return useCallback(
    (run: { id: number; payroll_period_id?: number | null }) => {
      queryClient.invalidateQueries({ queryKey: payrollRunKeys.list(orgId) });
      queryClient.invalidateQueries({
        queryKey: payrollRunKeys.forPeriod(orgId, run.payroll_period_id),
      });
      queryClient.invalidateQueries({ queryKey: payrollRunKeys.detail(orgId, run.id) });
      queryClient.invalidateQueries({ queryKey: payrollRunKeys.preview(orgId, run.id) });
    },
    [queryClient, orgId]
  );
}

// ---- Snackbar feedback (web enqueueSnackbar) ----
export function useNotice() {
  const [message, setMessage] = useState('');
  const noticeNode = (
    <Portal>
      <Snackbar visible={!!message} onDismiss={() => setMessage('')} duration={4000}>
        {message}
      </Snackbar>
    </Portal>
  );
  return { notify: setMessage, noticeNode };
}

// ---- Ledger options (web LedgerSelect, optional allowedGroups) ----
export function useRunLedgerOptions(allowedGroups: string[] | null, enabled: boolean) {
  const orgId = useOrganizationId();
  const query = useQuery({
    queryKey: ['accounts', orgId, 'ledgerOptions'],
    queryFn: () => ledgersApi.options(),
    enabled,
  });
  const groupsKey = allowedGroups ? allowedGroups.join('|') : '';
  return useMemo<SelectOption[]>(
    () =>
      extractLedgers(query.data, {
        allowedGroups: groupsKey ? groupsKey.split('|') : [],
      }).map((ledger) => ({ value: String(ledger.id), label: ledger.name })),
    [query.data, groupsKey]
  );
}

// ---- Status helpers ----
export const runStatusLabel = (status?: string | null) =>
  (dictionary.hr.payrollRuns.status as Record<string, string>)[(status || '').toLowerCase()];

// Web formats amounts with toLocaleString(); en-US keeps the grouping stable on devices.
export const localeNumber = (value?: number | null) => Number(value || 0).toLocaleString();

export const money2 = (value?: number | null) =>
  Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// ---- Salary sheet rows (shared by PayrollRunActions, PayrollRunItemAction and
// PayrollApprovalDialog's preview handlers) ----
export type SalarySheetRow = { run: PayrollRun; computed: PayslipComputed };

export function buildSalarySheet(
  previewResponse: PayrollPreviewResponse | undefined,
  payrollRun: PayrollRun,
  companyWideRunLabel: string
) {
  const monthNames = dictionary.hr.payrollRuns.months;
  const previewRows = previewResponse?.data?.rows || previewResponse?.rows || [];
  const rows: SalarySheetRow[] = previewRows.map((row) => {
    // A minimal run object built from the preview row.
    const run = {
      ...payrollRun,
      employee: row.employee,
      allowances: row.allowances || [],
      deductions: row.deductions || [],
      employer_contributions: row.employer_contributions || [],
      basic_salary: row.basic_salary || 0,
      gross_salary: row.gross_salary || 0,
      net_salary: row.net_salary || 0,
      paye: row.paye || 0,
      taxable_income: row.taxable_income || 0,
      total_allowances: row.total_allowances || 0,
      total_deductions: row.total_deductions || 0,
    } as unknown as PayrollRun;
    return {
      run,
      computed: getPayslipCalculations(
        run as unknown as Parameters<typeof getPayslipCalculations>[0]
      ),
    };
  });

  let periodLabel = payrollRun.cost_center?.name || companyWideRunLabel;
  if (payrollRun?.period) {
    const monthIndex = payrollRun.period.month;
    const monthName =
      monthIndex && monthIndex >= 1 && monthIndex <= 12 ? monthNames[monthIndex - 1] : '';
    const year = payrollRun.period.year || '';
    periodLabel = `${monthName} ${year} - ${periodLabel}`;
  }
  return { rows, periodLabel };
}

// PayrollRunItemAction passes the run's own period, shaped like a PayrollPeriod.
export function periodFromRun(payrollRun: PayrollRun): PayrollPeriod | undefined {
  const monthNames = dictionary.hr.payrollRuns.months;
  if (!payrollRun.period) return undefined;
  const month = payrollRun.period.month || 0;
  return {
    id: payrollRun.period.id,
    year: payrollRun.period.year || 0,
    month,
    monthName: month >= 1 && month <= 12 ? monthNames[month - 1] : '',
    status: '',
    remarks: '',
  };
}
