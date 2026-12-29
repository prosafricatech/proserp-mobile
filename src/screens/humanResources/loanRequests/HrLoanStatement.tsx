import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, Text, TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  loanRequestsApi,
  type HrLoanStatement as HrLoanStatementData,
} from '../../../api/modules/humanResources/loanRequests/services';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { SelectInput } from '../../../components/form/SelectField';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import HrDecisionDialog from '../HrDecisionDialog';
import LoanStatementView from './LoanStatementView';

const t = dictionary.hr.loanRequests;
const tips = dictionary.tooltips;

type Props = {
  data: HrLoanStatementData | undefined;
  isLoading: boolean;
  loanId: number;
  onNotice: (message: string) => void;
};

// HR side of live-repo LoanStatement: the shared statement plus excused-period (recovery
// skip) management and manual-receipt reversal.
export default function HrLoanStatement({ data, isLoading, loanId, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [skipOpen, setSkipOpen] = useState(false);
  const [skipPeriodId, setSkipPeriodId] = useState('');
  const [skipRemarks, setSkipRemarks] = useState('');
  const [skipError, setSkipError] = useState('');
  const [confirm, setConfirm] = useState<
    { kind: 'unskip'; skipId: number } | { kind: 'receipt'; repaymentId: number } | null
  >(null);

  // ---- Queries ----
  const periodsQuery = useQuery({
    queryKey: ['humanResources', organizationId, 'payrollPeriods', 'loanSkipOptions'],
    queryFn: () => loanRequestsApi.payrollPeriods(),
    enabled: skipOpen,
  });
  const periodOptions = (periodsQuery.data?.data ?? []).map((period) => ({
    value: String(period.id),
    label: `${t.statement.months[period.month - 1] || period.month} ${period.year}`,
  }));

  // ---- Mutations ----
  const refresh = () =>
    queryClient.invalidateQueries({
      queryKey: ['humanResources', organizationId, 'loanRequests'],
    });
  const onFail = (error: unknown) => onNotice(getErrorMessage(error, t.common.somethingWentWrong));

  const skipMutation = useMutation({
    mutationFn: loanRequestsApi.skipRecovery,
    onSuccess: (response) => {
      void refresh();
      onNotice(response?.message || t.statement.messages.excused);
      setSkipOpen(false);
      setSkipPeriodId('');
      setSkipRemarks('');
    },
    onError: (error) => setSkipError(getErrorMessage(error, t.common.somethingWentWrong)),
  });
  const unskipMutation = useMutation({
    mutationFn: loanRequestsApi.unskipRecovery,
    onSuccess: () => {
      void refresh();
      onNotice(t.statement.messages.skipReversed);
    },
    onError: onFail,
  });
  const reverseReceiptMutation = useMutation({
    mutationFn: loanRequestsApi.reverseRepaymentReceipt,
    onSuccess: () => {
      void refresh();
      void queryClient.invalidateQueries({ queryKey: ['accounts', organizationId] });
      onNotice(t.statement.messages.receiptReversed);
    },
    onError: onFail,
  });

  // Only the HR/Accounts view may reverse a receipt or manage skips.
  const canReverseReceipt =
    checkOrganizationPermission(PERMISSIONS.LOANS_EDIT) &&
    checkOrganizationPermission(PERMISSIONS.ACCOUNTS_TRANSACTIONS_DELETE);
  const canManageSkips = checkOrganizationPermission(PERMISSIONS.LOANS_EDIT);
  const skips = data?.skips ?? [];

  const excused =
    data && canManageSkips && data.loan.status === 'approved' && !data.summary.fully_recovered ? (
      <View style={styles.block}>
        <View style={styles.headingRow}>
          <Text style={[styles.heading, { color: palette.textPrimary }]}>
            {t.statement.excused.heading}
          </Text>
          <Button mode="outlined" icon="plus-circle-outline" onPress={() => setSkipOpen(true)}>
            {t.statement.excused.skipButton}
          </Button>
        </View>
        {skips.length === 0 ? (
          <View style={[styles.alert, { borderColor: palette.info }]}>
            <Text style={{ color: palette.textPrimary }}>{t.statement.excused.empty}</Text>
          </View>
        ) : (
          <View style={[styles.table, { borderColor: palette.divider }]}>
            <View style={[styles.tableRow, { borderColor: palette.divider }]}>
              <Text style={[styles.cell, styles.headCell, { color: palette.textPrimary }]}>
                {t.statement.excused.columns.period}
              </Text>
              <Text style={[styles.cell, styles.headCell, { color: palette.textPrimary }]}>
                {t.statement.excused.columns.remarks}
              </Text>
              <Text style={[styles.actionCell, styles.headCell, { color: palette.textPrimary }]}>
                {t.statement.excused.columns.actions}
              </Text>
            </View>
            {skips.map((skip) => (
              <View key={skip.id} style={[styles.tableRow, { borderColor: palette.divider }]}>
                <Text style={[styles.cell, { color: palette.textPrimary }]}>
                  {skip.period_label || `#${skip.period_id}`}
                </Text>
                <Text style={[styles.cell, { color: palette.textPrimary }]}>
                  {skip.remarks || '—'}
                </Text>
                <View style={styles.actionCell}>
                  <IconButton
                    icon="delete-outline"
                    size={18}
                    iconColor={palette.error}
                    disabled={unskipMutation.isPending}
                    accessibilityLabel={tips.reversePutThisPeriodBackIn}
                    onPress={() => setConfirm({ kind: 'unskip', skipId: skip.id })}
                  />
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    ) : null;

  return (
    <>
      <LoanStatementView
        data={data}
        isLoading={isLoading}
        afterSummary={excused}
        renderHistoryAction={
          canReverseReceipt
            ? (row) =>
                row.type === 'manual_repayment' && row.loan_repayment_id ? (
                  <IconButton
                    icon="replay"
                    size={18}
                    iconColor={palette.warning}
                    disabled={reverseReceiptMutation.isPending}
                    accessibilityLabel={tips.reverseReceipt}
                    onPress={() =>
                      setConfirm({ kind: 'receipt', repaymentId: row.loan_repayment_id! })
                    }
                  />
                ) : null
            : undefined
        }
      />

      {skipOpen ? (
        <HrDecisionDialog
          title={t.statement.skipDialog.title}
          cancelLabel={t.common.cancel}
          submitting={skipMutation.isPending}
          errorMessage={skipError}
          onErrorDismiss={() => setSkipError('')}
          onDismiss={() => setSkipOpen(false)}
          actions={[
            {
              label: t.statement.skipDialog.skip,
              color: palette.primary,
              disabled: !skipPeriodId,
              onPress: () =>
                skipMutation.mutate({
                  id: loanId,
                  payroll_period_id: Number(skipPeriodId),
                  remarks: skipRemarks || undefined,
                }),
            },
          ]}
        >
          <View style={[styles.alert, { borderColor: palette.info }]}>
            <Text style={{ color: palette.textPrimary }}>{t.statement.skipDialog.info}</Text>
          </View>
          <SelectInput
            label={t.statement.skipDialog.payrollPeriod}
            options={periodOptions}
            value={skipPeriodId}
            onChange={(option) => setSkipPeriodId(option.value)}
          />
          <TextInput
            mode="outlined"
            label={t.statement.skipDialog.remarksOptional}
            placeholder={t.statement.skipDialog.remarksPlaceholder}
            multiline
            numberOfLines={2}
            value={skipRemarks}
            onChangeText={setSkipRemarks}
          />
        </HrDecisionDialog>
      ) : null}

      <ConfirmDialog
        visible={!!confirm}
        title={
          confirm?.kind === 'unskip'
            ? t.statement.dialog.reverseSkipTitle
            : t.statement.dialog.reverseReceiptTitle
        }
        message={
          confirm?.kind === 'unskip'
            ? t.statement.dialog.reverseSkipContent
            : t.statement.dialog.reverseReceiptContent
        }
        confirmLabel={tips.reverse}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm?.kind === 'unskip')
            unskipMutation.mutate({ id: loanId, skipId: confirm.skipId });
          else if (confirm?.kind === 'receipt') reverseReceiptMutation.mutate(confirm.repaymentId);
          setConfirm(null);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  block: { gap: 8 },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  heading: { fontFamily: fonts.semiBold, fontSize: 16 },
  alert: { borderWidth: 1, borderRadius: 8, padding: 12 },
  table: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: 8,
    gap: 8,
  },
  cell: { flex: 1 },
  headCell: { fontFamily: fonts.semiBold },
  actionCell: { width: 64, alignItems: 'flex-end', textAlign: 'right' },
});
