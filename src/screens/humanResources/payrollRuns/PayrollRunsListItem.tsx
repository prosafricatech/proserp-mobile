import { useMutation, useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Chip, Icon, ProgressBar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import type { PayrollPeriod } from '../../../api/modules/humanResources/payrollPeriods/types';
import {
  payrollRunsApi,
  type PayrollPreviewLine,
  type PayrollPreviewRow,
  type PostTransactionsPayload,
  type RunPayslip,
} from '../../../api/modules/humanResources/payrollRuns/services';
import type { PayrollRun } from '../../../api/modules/humanResources/payrollRuns/types';
import { useAuth } from '../../../auth/AuthProvider';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { fonts, type Palette } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import type { MappedPayslip } from '../payroll/PayslipViewDialog';
import { formatPayslipPeriod, processPayslips, statusTone } from '../payroll/payrollUtils';
import PayrollPaymentsTab from './PayrollPaymentsTab';
import { PayrollRunActions, type PayrollRunAction } from './PayrollRunActions';
import { PayslipViewDialog, SimulationDialog, type SimulationResult } from './PayrollRunDialogs';
import { ApprovalsTab } from './PayrollRunTabs';
import {
  payrollRunKeys,
  runStatusLabel,
  useInvalidatePayrollRun,
  useNotice,
  useOrganizationId,
} from './payrollRunShared';
import PayslipsList, { type ProcessedPayslip } from './PayslipsList';
import SummaryTab from './SummaryTab';

const t = dictionary.hr.payrollRuns;

type Tab = 'summary' | 'approvals' | 'payments' | 'payableSettlements' | 'payslips';

const toneColor = (status: string, palette: Palette) =>
  ({
    success: palette.success,
    warning: palette.warning,
    error: palette.error,
    info: palette.info,
    default: palette.info,
  })[statusTone(status)];

// Per-type breakdown for the Summary tab, grouped by label (the salary sheet's convention).
const sumByLabel = (
  rows: PayrollPreviewRow[],
  key: 'allowances' | 'deductions' | 'employer_contributions',
  excludeTax = false
) => {
  const map = new Map<string, number>();
  rows.forEach((row) => {
    ((row[key] || []) as PayrollPreviewLine[]).forEach((item) => {
      if (excludeTax && item.category === 'tax') return;
      map.set(item.label, (map.get(item.label) || 0) + (item.amount || 0));
    });
  });
  return Array.from(map.entries()).map(([label, amount]) => ({ label, amount }));
};

type Props = {
  payrollRun: PayrollRun;
  selectedPayrollPeriod: PayrollPeriod | null;
};

// Port of live-repo humanResources/payrollRuns/PayrollRunsListItem.tsx: a run summary row
// that expands into its action bar and Summary / Approvals / Payments / Payable Settlements /
// Payslips tabs.
export default function PayrollRunsListItem({ payrollRun, selectedPayrollPeriod }: Props) {
  const { palette } = useAppTheme();
  const orgId = useOrganizationId();
  const { organizationHasSubscribed, checkOrganizationPermission } = useAuth();
  const invalidate = useInvalidatePayrollRun();
  const { notify, noticeNode } = useNotice();
  const [expanded, setExpanded] = useState(false);
  const [tabValue, setTabValue] = useState<Tab>('summary');
  const [simulationResult, setSimulationResult] = useState<SimulationResult | undefined>(undefined);
  const [isSimulating, setIsSimulating] = useState(false);
  const [selectedPayslip, setSelectedPayslip] = useState<MappedPayslip | null>(null);

  const status = payrollRun.status?.toLowerCase() || 'draft';
  const isDraft = status === 'draft';
  const isSubmitted = status === 'submitted';
  const isApproved = status === 'approved';
  const isPosted = status === 'posted';
  const isPartiallyPaid = status === 'partially_paid';
  const isPaid = status === 'paid';
  const isCompleted = status === 'completed';
  const hasChain = Boolean(payrollRun.approval_chain_id || payrollRun.approval_chain);
  // Real payslips exist from submission onwards; a draft has nothing to show yet.
  const hasPayslips = !isDraft;
  const orgHasAccountsAndFinance = organizationHasSubscribed(MODULES.ACCOUNTS_AND_FINANCE);
  const hasPaymentsTabs = orgHasAccountsAndFinance && (isPosted || isPartiallyPaid || isPaid);
  const canReversePayment = checkOrganizationPermission(PERMISSIONS.ACCOUNTS_TRANSACTIONS_DELETE);
  const canEditPayment = checkOrganizationPermission(PERMISSIONS.ACCOUNTS_TRANSACTIONS_EDIT);

  const errorText = (error: unknown) => getErrorMessage(error, t.listItem.somethingWentWrong);
  const onRunChanged = () => invalidate(payrollRun);

  // ---- Queries ----
  const previewQuery = useQuery({
    queryKey: payrollRunKeys.preview(orgId, payrollRun.id),
    queryFn: () => payrollRunsApi.preview({ id: payrollRun.id, employee_ids: [] }),
    enabled: expanded,
  });
  const previewRows = useMemo(
    () => previewQuery.data?.data?.rows || previewQuery.data?.rows || [],
    [previewQuery.data]
  );
  const previewTotals = previewQuery.data?.data?.totals || previewQuery.data?.totals || null;
  const allowanceBreakdown = useMemo(() => sumByLabel(previewRows, 'allowances'), [previewRows]);
  // PAYE has its own summary card, so it stays out of the deduction breakdown.
  const deductionBreakdown = useMemo(
    () => sumByLabel(previewRows, 'deductions', true),
    [previewRows]
  );
  const contributionBreakdown = useMemo(
    () => sumByLabel(previewRows, 'employer_contributions'),
    [previewRows]
  );
  const totalEmployerContributions = contributionBreakdown.reduce((s, c) => s + c.amount, 0);
  const totalEmployerCost = (previewTotals?.gross_salary || 0) + totalEmployerContributions;

  const detailQuery = useQuery({
    queryKey: payrollRunKeys.detail(orgId, payrollRun.id),
    queryFn: () => payrollRunsApi.show(payrollRun.id),
    enabled: expanded,
  });
  const runDetails = detailQuery.data || payrollRun;

  const paymentsQuery = useQuery({
    queryKey: payrollRunKeys.payments(orgId, payrollRun.id),
    queryFn: () => payrollRunsApi.payments(payrollRun.id),
    enabled: expanded && hasPaymentsTabs,
  });
  const allPayments = useMemo(() => paymentsQuery.data?.data || [], [paymentsQuery.data]);
  const employeePayments = allPayments.filter((p) => p.type === 'employee_payment');
  const payableSettlementPayments = allPayments.filter((p) => p.type === 'payable_settlement');

  const hasApprovalsTab =
    hasChain ||
    ['submitted', 'approved', 'posted', 'paid'].includes(status) ||
    (runDetails?.approvals?.length ?? 0) > 0;

  // Tab order: Summary, Approvals, Payments, Payable Settlements, Payslips.
  const tabs: { value: Tab; label: string }[] = [
    { value: 'summary', label: t.listItem.tabs.summary },
    ...(hasApprovalsTab ? [{ value: 'approvals' as Tab, label: t.listItem.tabs.approvals }] : []),
    ...(hasPaymentsTabs
      ? [
          { value: 'payments' as Tab, label: t.listItem.tabs.payments },
          { value: 'payableSettlements' as Tab, label: t.listItem.tabs.payableSettlements },
        ]
      : []),
    ...(hasPayslips ? [{ value: 'payslips' as Tab, label: t.listItem.tabs.payslips }] : []),
  ];
  // A status change that hides the current tab falls back to Summary (web effect).
  const activeTab = tabs.some((tab) => tab.value === tabValue) ? tabValue : 'summary';

  const processedPayslips = useMemo(
    () => processPayslips((runDetails?.payslips || []) as RunPayslip[]),
    [runDetails]
  );

  const employeeName =
    `${payrollRun.employee?.first_name || ''} ${payrollRun.employee?.last_name || ''}`.trim();
  const runLabel = employeeName || payrollRun.cost_center?.name || t.listItem.companyWideRun;
  const periodLabel = formatPayslipPeriod(
    {
      run: payrollRun.period
        ? { period: payrollRun.period as { year: number; month: number } }
        : null,
    },
    t.months
  );

  // ---- Mutations ----
  const successThen = (message: string) => () => {
    onRunChanged();
    notify(message);
  };
  const onError = (error: unknown) => notify(errorText(error));

  const submitMutation = useMutation({
    mutationFn: () => payrollRunsApi.submit({ id: payrollRun.id }),
    onSuccess: (response) => {
      onRunChanged();
      notify(response?.message || t.listItem.messages.submitted);
    },
    onError,
  });
  const approveMutation = useMutation({
    mutationFn: () => payrollRunsApi.approve(payrollRun.id),
    onSuccess: successThen(t.listItem.messages.approved),
    onError,
  });
  const completeMutation = useMutation({
    mutationFn: () => payrollRunsApi.complete(payrollRun.id),
    onSuccess: successThen(t.listItem.messages.completed),
    onError,
  });
  const reverseCompleteMutation = useMutation({
    mutationFn: () => payrollRunsApi.reverseComplete(payrollRun.id),
    onSuccess: successThen(t.listItem.messages.revertedToApproved),
    onError,
  });
  const withdrawMutation = useMutation({
    mutationFn: () => payrollRunsApi.withdraw(payrollRun.id),
    onSuccess: successThen(t.listItem.messages.withdrawn),
    onError,
  });
  const reverseTransactionsMutation = useMutation({
    mutationFn: () => payrollRunsApi.reverseTransactions(payrollRun.id),
    onSuccess: successThen(t.listItem.messages.transactionsReversed),
    onError,
  });
  const postMutation = useMutation({
    mutationFn: (data: PostTransactionsPayload) =>
      payrollRunsApi.postTransactions({ id: payrollRun.id, ...data }),
    onSuccess: (response) => {
      onRunChanged();
      notify(
        response?.journal_voucher?.voucher_no
          ? t.listItem.messages.postedWithVoucher.replace(
              '{voucher}',
              response.journal_voucher.voucher_no
            )
          : t.listItem.messages.posted
      );
    },
    onError,
  });
  const deleteMutation = useMutation({
    mutationFn: () => payrollRunsApi.remove(payrollRun.id),
    onSuccess: successThen(t.listItem.messages.deleted),
    onError,
  });

  const handleAction = (action: PayrollRunAction, data?: PostTransactionsPayload) => {
    switch (action) {
      case 'submit':
        return submitMutation.mutate();
      case 'approve':
        return approveMutation.mutate();
      case 'post':
        return postMutation.mutate(data as PostTransactionsPayload);
      case 'complete':
        return completeMutation.mutate();
      case 'reverse-complete':
        return reverseCompleteMutation.mutate();
      case 'withdraw':
        return withdrawMutation.mutate();
      case 'reverse-transactions':
        return reverseTransactionsMutation.mutate();
      case 'delete':
        return deleteMutation.mutate();
    }
  };

  // ---- Simulation / payslip view ----
  const handleSimulateEmployee = async (employeeId: number) => {
    setIsSimulating(true);
    try {
      const response = await payrollRunsApi.simulate({
        id: payrollRun.id,
        employee_id: employeeId,
      });
      setSimulationResult(((response as { data?: unknown })?.data || response) as SimulationResult);
      notify(t.listItem.messages.simulationGenerated);
    } catch (error) {
      notify(errorText(error));
    } finally {
      setIsSimulating(false);
    }
  };

  // A run's payslips don't carry their own period; the parent run's is attached.
  const handleViewPayslip = (payslip: ProcessedPayslip) =>
    setSelectedPayslip({
      ...payslip,
      allowances: payslip.allowances || [],
      deductions: payslip.deductions || [],
      employer_contributions: payslip.employer_contributions || [],
      run: {
        ...((payslip.run as object) || {}),
        period: payrollRun.period as { year: number; month: number } | undefined,
      },
    } as unknown as MappedPayslip);

  const chipColor = toneColor(payrollRun.status || '', palette);
  const statusText =
    (payrollRun.status?.toLowerCase() === 'submitted' ? payrollRun.status_label : undefined) ||
    runStatusLabel(payrollRun.status || 'draft') ||
    payrollRun.status_label ||
    payrollRun.status ||
    t.status.draft;
  const isLoading = previewQuery.isLoading || detailQuery.isLoading || previewQuery.isRefetching;

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((value) => !value)}
        style={styles.summary}
      >
        <Icon
          source={expanded ? 'minus-box-outline' : 'plus-box-outline'}
          size={22}
          color={expanded ? palette.primary : palette.textSecondary}
        />
        <Icon source="receipt-text-outline" size={18} color={palette.textSecondary} />
        <Text style={[styles.title, { color: palette.textPrimary }]}>
          {runLabel}
          {payrollRun.employee ? (
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {` (${payrollRun.employee.employee_number})`}
            </Text>
          ) : null}
        </Text>
        <View style={styles.chips}>
          {periodLabel !== '-' ? (
            <Chip compact mode="outlined">
              {periodLabel}
            </Chip>
          ) : null}
          <Chip
            compact
            style={{ backgroundColor: chipColor }}
            textStyle={[styles.statusText, { color: palette.primaryContrast }]}
          >
            {statusText}
          </Chip>
        </View>
      </Pressable>

      {expanded ? (
        <View style={[styles.details, { borderColor: palette.divider }]}>
          {isLoading ? (
            <ProgressBar indeterminate />
          ) : (
            <>
              <PayrollRunActions
                isDraft={isDraft}
                isSubmitted={isSubmitted}
                isApproved={isApproved}
                isPosted={isPosted}
                isPartiallyPaid={isPartiallyPaid}
                isPaid={isPaid}
                isCompleted={isCompleted}
                hasChain={hasChain}
                payrollRunId={payrollRun.id}
                payrollRun={payrollRun}
                onAction={handleAction}
                isSubmitting={submitMutation.isPending}
                isDeleting={deleteMutation.isPending}
                isApproving={approveMutation.isPending}
                isPosting={postMutation.isPending}
                runLabel={runLabel}
                isCompleting={completeMutation.isPending}
                isReversingComplete={reverseCompleteMutation.isPending}
                isWithdrawing={withdrawMutation.isPending}
                isReversingTransactions={reverseTransactionsMutation.isPending}
                selectedPayrollPeriod={selectedPayrollPeriod}
                onNotice={notify}
              />

              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.tabs}>
                  {tabs.map((tab) => (
                    <Chip
                      key={tab.value}
                      selected={activeTab === tab.value}
                      showSelectedCheck={false}
                      mode={activeTab === tab.value ? 'flat' : 'outlined'}
                      onPress={() => setTabValue(tab.value)}
                    >
                      {tab.label}
                    </Chip>
                  ))}
                </View>
              </ScrollView>

              {activeTab === 'summary' ? (
                <SummaryTab
                  basic_salary={previewTotals?.basic_salary}
                  employees={previewTotals?.employees}
                  gross_salary={previewTotals?.gross_salary}
                  net_salary={previewTotals?.net_salary}
                  paye={previewTotals?.paye}
                  total_allowances={previewTotals?.total_allowances}
                  total_deductions={previewTotals?.total_deductions}
                  total_employer_contributions={totalEmployerContributions}
                  total_employer_cost={totalEmployerCost}
                  allowance_breakdown={allowanceBreakdown}
                  deduction_breakdown={deductionBreakdown}
                  contribution_breakdown={contributionBreakdown}
                  onSimulate={isDraft ? handleSimulateEmployee : undefined}
                  isSimulating={isSimulating}
                />
              ) : null}
              {activeTab === 'approvals' ? (
                <ApprovalsTab
                  payrollRun={runDetails}
                  selectedPayrollPeriod={selectedPayrollPeriod}
                  onNotice={notify}
                />
              ) : null}
              {activeTab === 'payments' ? (
                <PayrollPaymentsTab
                  payments={employeePayments}
                  payrollRunId={payrollRun.id}
                  emptyMessage={t.listItem.noEmployeePayments}
                  canReverse={canReversePayment}
                  canEdit={canEditPayment}
                  onNotice={notify}
                />
              ) : null}
              {activeTab === 'payableSettlements' ? (
                <PayrollPaymentsTab
                  payments={payableSettlementPayments}
                  payrollRunId={payrollRun.id}
                  emptyMessage={t.listItem.noPayableSettlements}
                  canReverse={canReversePayment}
                  canEdit={canEditPayment}
                  onNotice={notify}
                />
              ) : null}
              {activeTab === 'payslips' ? (
                <PayslipsList
                  payrollRunId={payrollRun.id}
                  allPayslips={processedPayslips}
                  onViewPayslip={handleViewPayslip}
                  runStatus={payrollRun.status || 'approved'}
                  isPosted={isPosted}
                />
              ) : null}
            </>
          )}
        </View>
      ) : null}

      {simulationResult !== undefined ? (
        <SimulationDialog data={simulationResult} onClose={() => setSimulationResult(undefined)} />
      ) : null}
      {selectedPayslip ? (
        <PayslipViewDialog
          payslip={selectedPayslip}
          isLoading={false}
          onDismiss={() => setSelectedPayslip(null)}
        />
      ) : null}
      {noticeNode}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderTopWidth: 2, borderRadius: 10, marginBottom: 12 },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    padding: 12,
  },
  title: { flex: 1, minWidth: 120, fontFamily: fonts.semiBold },
  chips: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  statusText: { textTransform: 'capitalize' },
  details: { borderTopWidth: 1, padding: 12, gap: 12 },
  tabs: { flexDirection: 'row', gap: 8 },
});
