import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, HelperText, IconButton, TextInput } from 'react-native-paper';
import type { PayrollPeriod } from '../../../api/modules/humanResources/payrollPeriods/types';
import {
  payrollRunsApi,
  type ApprovalDecision,
} from '../../../api/modules/humanResources/payrollRuns/services';
import type { PayrollRun } from '../../../api/modules/humanResources/payrollRuns/types';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import HrDecisionDialog from '../HrDecisionDialog';
import { buildSalarySheet, payrollRunKeys, useOrganizationId } from './payrollRunShared';
import RunSalarySheet, { type SalarySheetData } from './RunSalarySheet';
import SummaryTab, { type BreakdownLine } from './SummaryTab';

const t = dictionary.hr.payrollRuns.approvalDialog;

export type { ApprovalDecision };
export type PayrollRunApproval = NonNullable<PayrollRun['approvals']>[number];

type ApprovalLike =
  | {
      status?: string;
      label?: string;
      status_label?: string;
    }
  | null
  | undefined;

export const getPayrollApprovalDecision = (
  approval: ApprovalLike
): ApprovalDecision | 'unknown' => {
  const status = String(approval?.status || '').toLowerCase();
  const label = String(approval?.label || approval?.status_label || '').toLowerCase();
  if (status === 'rejected' || label === 'rejected') return 'rejected';
  if (status === 'on hold' || label === 'on hold') return 'on hold';
  if (status === 'approved' || label === 'approved') return 'approved';
  if (status === 'active' && label === 'approved') return 'approved';
  return 'unknown';
};

type ChainLevel = NonNullable<NonNullable<PayrollRun['approval_chain']>['levels']>[number] & {
  position_index?: number;
};

export const getNextPendingPayrollLevel = (payrollRun: PayrollRun | undefined) => {
  if (!payrollRun) return undefined;
  const levels = [...((payrollRun.approval_chain?.levels || []) as ChainLevel[])].sort(
    (a, b) => Number(a.position_index || a.level || 0) - Number(b.position_index || b.level || 0)
  );
  if (!levels.length) return undefined;
  const latestApproval = payrollRun.approvals?.[payrollRun.approvals.length - 1];
  if (!latestApproval) return levels[0];
  if (getPayrollApprovalDecision(latestApproval) !== 'approved') return undefined;
  const latestLevelId = Number(
    latestApproval.chain_level_id || latestApproval.approval_chain_level_id
  );
  if (!latestLevelId) return levels[0];
  const latestLevelIndex = levels.findIndex((level) => Number(level.id) === latestLevelId);
  if (latestLevelIndex < 0) return undefined;
  return levels[latestLevelIndex + 1];
};

const getEditedPayrollApprovalLevelId = (approval: PayrollRunApproval | undefined) =>
  Number(
    (approval?.approval_chain_level as { id?: number } | undefined)?.id ||
      approval?.chain_level_id ||
      approval?.approval_chain_level_id
  );

type PayslipLike = Record<string, unknown>;
type LineLike = {
  label?: string;
  amount?: number | string;
  value?: number | string;
  category?: string;
};

const linesOf = (payslip: PayslipLike, key: string) =>
  (Array.isArray(payslip[key]) ? payslip[key] : []) as LineLike[];

const lineAmount = (item: LineLike) => Number(item.amount) || Number(item.value) || 0;

// Groups per-payslip line items by label (the displayed name).
const sumByLabel = (payslips: PayslipLike[], key: string, excludeTax = false): BreakdownLine[] => {
  const map = new Map<string, number>();
  payslips.forEach((payslip) => {
    linesOf(payslip, key).forEach((item) => {
      if (excludeTax && item.category === 'tax') return;
      const label = String(item.label);
      map.set(label, (map.get(label) || 0) + lineAmount(item));
    });
  });
  return Array.from(map.entries()).map(([label, amount]) => ({ label, amount }));
};

const calculateSummaryFromPayslips = (payslips: PayslipLike[] = []) => {
  const totals = {
    basic_salary: 0,
    employees_count: 0,
    gross_salary: 0,
    net_salary: 0,
    paye: 0,
    total_allowances: 0,
    total_deductions: 0,
    total_employer_contributions: 0,
    total_employer_cost: 0,
    allowance_breakdown: [] as BreakdownLine[],
    // PAYE has its own summary card, so it is left out of the deduction breakdown.
    deduction_breakdown: [] as BreakdownLine[],
    contribution_breakdown: [] as BreakdownLine[],
  };
  if (!Array.isArray(payslips) || payslips.length === 0) return totals;

  payslips.forEach((payslip) => {
    const basicSalary = Number(payslip.basic_salary) || 0;
    const paye = Number(payslip.paye) || 0;
    const allowancesSum = linesOf(payslip, 'allowances').reduce((s, a) => s + lineAmount(a), 0);
    const deductionsSum = linesOf(payslip, 'deductions').reduce((s, d) => s + lineAmount(d), 0);
    const contributionsSum = linesOf(payslip, 'employer_contributions').reduce(
      (s, c) => s + lineAmount(c),
      0
    );
    const grossSalary = basicSalary + allowancesSum;
    // PAYE is already one of the deduction rows; matches Payslip::net_salary.
    const netSalary = grossSalary - deductionsSum;
    totals.basic_salary += basicSalary;
    totals.paye += paye;
    totals.total_allowances += allowancesSum;
    totals.total_deductions += deductionsSum;
    totals.total_employer_contributions += contributionsSum;
    totals.gross_salary += grossSalary;
    totals.net_salary += netSalary;
  });
  totals.employees_count = payslips.length;
  totals.allowance_breakdown = sumByLabel(payslips, 'allowances');
  totals.deduction_breakdown = sumByLabel(payslips, 'deductions', true);
  totals.contribution_breakdown = sumByLabel(payslips, 'employer_contributions');
  totals.total_employer_cost = totals.gross_salary + totals.total_employer_contributions;
  return totals;
};

type Props = {
  isEditMode: boolean;
  payrollRun: PayrollRun;
  approval?: PayrollRunApproval;
  onClose: () => void;
  selectedPayrollPeriod?: PayrollPeriod | null;
  onNotice: (message: string) => void;
};

// Port of live-repo humanResources/payrollRuns/PayrollApprovalDialog.tsx. Mounted only while
// open, so the remarks/date start from the approval being edited (web resets them on open).
export default function PayrollApprovalDialog({
  isEditMode,
  payrollRun,
  approval,
  onClose,
  selectedPayrollPeriod,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();
  const [remarks, setRemarks] = useState(approval?.remarks || '');
  const [remarksError, setRemarksError] = useState('');
  const [approvalDate, setApprovalDate] = useState(
    approval?.approval_date ? String(approval.approval_date) : new Date().toISOString()
  );
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoadingSalarySheet, setIsLoadingSalarySheet] = useState(false);
  const [salarySheetData, setSalarySheetData] = useState<SalarySheetData | null>(null);

  const summary = calculateSummaryFromPayslips(payrollRun.payslips as PayslipLike[]);
  const pendingLevel = getNextPendingPayrollLevel(payrollRun);

  // ---- Record decision ----
  const { mutate: addApproval, isPending: isSubmitting } = useMutation({
    mutationFn: payrollRunsApi.addApproval,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: payrollRunKeys.detail(orgId, payrollRun.id) });
      queryClient.invalidateQueries({ queryKey: payrollRunKeys.list(orgId) });
      onNotice(t.recorded);
      onClose();
    },
    onError: (error: { response?: { data?: { message?: string } } }) =>
      setErrorMessage(error?.response?.data?.message || t.somethingWentWrong),
  });

  // ---- Salary sheet preview ----
  const handleOpenSalarySheet = async () => {
    setIsLoadingSalarySheet(true);
    try {
      const previewResponse = await payrollRunsApi.preview({ id: payrollRun.id });
      setSalarySheetData(buildSalarySheet(previewResponse, payrollRun, t.companyWideRun));
    } catch (error) {
      const message = (error as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      setErrorMessage(message || t.somethingWentWrong);
    } finally {
      setIsLoadingSalarySheet(false);
    }
  };

  const handleDecision = (status: ApprovalDecision) => {
    if (status === 'rejected' && !remarks.trim()) {
      setRemarksError(t.remarksRequired);
      return;
    }
    const chainLevelId = isEditMode
      ? getEditedPayrollApprovalLevelId(approval)
      : Number(pendingLevel?.id);
    if (!chainLevelId) {
      setErrorMessage(t.unableToResolveLevel);
      return;
    }
    setRemarksError('');
    addApproval({
      payroll_run_id: payrollRun.id,
      chain_level_id: chainLevelId,
      status,
      remarks,
      approval_date: approvalDate || undefined,
    });
  };

  return (
    <>
      <HrDecisionDialog
        title={isEditMode ? t.editTitle : t.title}
        cancelLabel={t.cancel}
        submitting={isSubmitting}
        errorMessage={errorMessage}
        onErrorDismiss={() => setErrorMessage('')}
        onDismiss={onClose}
        actions={[
          { label: t.reject, color: palette.error, onPress: () => handleDecision('rejected') },
          { label: t.approve, color: palette.success, onPress: () => handleDecision('approved') },
        ]}
      >
        <DateTimeInput
          label={t.approvalDate}
          value={approvalDate || null}
          onChange={(value) => setApprovalDate(value || '')}
        />

        <View style={styles.previewRow}>
          {isLoadingSalarySheet ? (
            <ActivityIndicator size={20} />
          ) : (
            <IconButton
              icon="file-eye-outline"
              size={22}
              iconColor={palette.info}
              accessibilityLabel={dictionary.tooltips.previewSalarySheet}
              onPress={handleOpenSalarySheet}
            />
          )}
        </View>
        <SummaryTab
          basic_salary={summary.basic_salary}
          employees={summary.employees_count}
          gross_salary={summary.gross_salary}
          net_salary={summary.net_salary}
          paye={summary.paye}
          total_allowances={summary.total_allowances}
          total_deductions={summary.total_deductions}
          total_employer_contributions={summary.total_employer_contributions}
          total_employer_cost={summary.total_employer_cost}
          allowance_breakdown={summary.allowance_breakdown}
          deduction_breakdown={summary.deduction_breakdown}
          contribution_breakdown={summary.contribution_breakdown}
        />

        <TextInput
          mode="outlined"
          label={t.remarks}
          multiline
          numberOfLines={2}
          value={remarks}
          error={!!remarksError}
          onChangeText={(value) => {
            setRemarksError('');
            setRemarks(value);
          }}
          style={{ backgroundColor: palette.paper }}
        />
        {remarksError ? <HelperText type="error">{remarksError}</HelperText> : null}
      </HrDecisionDialog>

      {/* The preview button shows its own spinner while loading. */}
      <RunSalarySheet
        data={salarySheetData}
        isLoading={false}
        onClose={() => setSalarySheetData(null)}
        selectedPayrollPeriod={selectedPayrollPeriod}
      />
    </>
  );
}

const styles = StyleSheet.create({
  previewRow: { flexDirection: 'row', justifyContent: 'flex-end', minHeight: 40 },
});
