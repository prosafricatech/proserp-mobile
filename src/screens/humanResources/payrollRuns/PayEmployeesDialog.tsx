import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Button,
  Checkbox,
  Chip,
  Divider,
  SegmentedButtons,
  Text,
} from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  payrollRunsApi,
  type PayBalanceRow,
} from '../../../api/modules/humanResources/payrollRuns/services';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import HrDecisionDialog from '../HrDecisionDialog';
import CommaAmountInput from './CommaAmountInput';
import {
  localeNumber,
  payrollRunKeys,
  useOrganizationId,
  useRunLedgerOptions,
} from './payrollRunShared';

const t = dictionary.hr.payrollRuns.payEmployees;

type Props = {
  onClose: () => void;
  payrollRunId: number;
  onSuccess?: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo humanResources/payrollRuns/PayEmployeesDialog.tsx. Two modes: pay
// everyone in full (no payslip_payments, the backend pays every balance) or pay selected
// (optionally partial) amounts per employee. Mounted only while open, so each opening
// starts from fresh state (web resets it in effects on open).
export default function PayEmployeesDialog({ onClose, payrollRunId, onSuccess, onNotice }: Props) {
  const { palette } = useAppTheme();
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();
  const ledgerOptions = useRunLedgerOptions(null, true);

  const [mode, setMode] = useState<'full' | 'partial'>('full');
  const [creditLedgerId, setCreditLedgerId] = useState(0);
  const [selected, setSelected] = useState<Record<number, boolean>>({});
  const [amounts, setAmounts] = useState<Record<number, string>>({});
  const [transactionDate, setTransactionDate] = useState(dayjs().toISOString());
  const [errorMessage, setErrorMessage] = useState('');

  // ---- Balances ----
  const { data, isLoading } = useQuery({
    queryKey: payrollRunKeys.payBalances(orgId, payrollRunId),
    queryFn: () => payrollRunsApi.payBalances(payrollRunId),
  });
  const payableRows = useMemo(
    () => (data?.rows || []).filter((row: PayBalanceRow) => row.balance_remaining > 0),
    [data]
  );

  // Every time balances (re)load, start from "everything owing, in full" (web effect on data).
  const [seededFrom, setSeededFrom] = useState<typeof data>(undefined);
  if (data !== seededFrom) {
    setSeededFrom(data);
    if (payableRows.length > 0) {
      const nextSelected: Record<number, boolean> = {};
      const nextAmounts: Record<number, string> = {};
      payableRows.forEach((row) => {
        nextSelected[row.payslip_id] = true;
        nextAmounts[row.payslip_id] = String(row.balance_remaining);
      });
      setSelected(nextSelected);
      setAmounts(nextAmounts);
    }
  }

  // ---- Pay ----
  const { mutate: pay, isPending } = useMutation({
    mutationFn: () => {
      const payload: {
        credit_ledger_id: number;
        payslip_payments?: { payslip_id: number; amount: number }[];
        transaction_date?: string;
      } = {
        credit_ledger_id: creditLedgerId,
        transaction_date: transactionDate || undefined,
      };
      if (mode === 'partial') {
        payload.payslip_payments = payableRows
          .filter((row) => selected[row.payslip_id])
          .map((row) => ({
            payslip_id: row.payslip_id,
            amount: Number(amounts[row.payslip_id] || 0),
          }))
          .filter((entry) => entry.amount > 0);
      }
      return payrollRunsApi.pay({ id: payrollRunId, ...payload });
    },
    onSuccess: (response) => {
      onNotice(response?.message || t.recorded);
      queryClient.invalidateQueries({ queryKey: payrollRunKeys.list(orgId) });
      queryClient.invalidateQueries({ queryKey: payrollRunKeys.detail(orgId, payrollRunId) });
      // web ['payrollRunsForPeriod'] (every period)
      queryClient.invalidateQueries({
        queryKey: ['humanResources', orgId, 'payrollRuns', 'forPeriod'],
      });
      queryClient.invalidateQueries({ queryKey: payrollRunKeys.payBalances(orgId, payrollRunId) });
      onSuccess?.();
      onClose();
    },
    onError: (error) => setErrorMessage(getErrorMessage(error)),
  });

  const allSelected =
    payableRows.length > 0 && payableRows.every((row) => selected[row.payslip_id]);
  const someSelected = payableRows.some((row) => selected[row.payslip_id]);
  const handleToggleSelectAll = (checked: boolean) =>
    setSelected((state) => {
      const next = { ...state };
      payableRows.forEach((row) => {
        next[row.payslip_id] = checked;
      });
      return next;
    });

  const partialTotal = payableRows
    .filter((row) => selected[row.payslip_id])
    .reduce((sum, row) => sum + Number(amounts[row.payslip_id] || 0), 0);
  const isValid =
    creditLedgerId > 0 &&
    (mode === 'full' ||
      payableRows.some((row) => selected[row.payslip_id] && Number(amounts[row.payslip_id]) > 0));

  const fullTotal = payableRows.reduce((sum, row) => sum + row.balance_remaining, 0);

  return (
    <HrDecisionDialog
      title={t.title}
      cancelLabel={t.cancel}
      submitting={isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      actions={[
        {
          label: t.pay,
          color: palette.success,
          disabled: !isValid || payableRows.length === 0,
          onPress: () => pay(),
        },
      ]}
    >
      <SegmentedButtons
        value={mode}
        onValueChange={(value) => setMode(value as 'full' | 'partial')}
        buttons={[
          { value: 'full', label: t.payInFull },
          { value: 'partial', label: t.paySelected },
        ]}
      />
      <SelectInput
        label={t.bankOrCash}
        options={ledgerOptions}
        value={creditLedgerId ? String(creditLedgerId) : ''}
        onChange={(option) => setCreditLedgerId(Number(option.value) || 0)}
      />
      <DateTimeInput
        label={t.paymentDate}
        value={transactionDate || null}
        onChange={(value) => setTransactionDate(value || '')}
      />

      {isLoading ? (
        <ActivityIndicator style={styles.loading} />
      ) : payableRows.length === 0 ? (
        <View style={[styles.alert, { borderColor: palette.success }]}>
          <Text style={{ color: palette.textPrimary }}>{t.allPaid}</Text>
        </View>
      ) : mode === 'full' ? (
        <View style={[styles.alert, { borderColor: palette.info }]}>
          <Text style={{ color: palette.textPrimary }}>
            {t.fullInfo
              .replace('{count}', String(payableRows.length))
              .replace(
                '{employees}',
                payableRows.length > 1 ? t.employeePlural : t.employeeSingular
              )
              .replace('{total}', localeNumber(fullTotal))}
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.selectRow}>
            <Checkbox.Android
              status={allSelected ? 'checked' : someSelected ? 'indeterminate' : 'unchecked'}
              onPress={() => handleToggleSelectAll(!allSelected)}
              accessibilityLabel={t.selectAll}
            />
            <View style={styles.flex} />
            <Button compact onPress={() => handleToggleSelectAll(true)} disabled={allSelected}>
              {t.selectAll}
            </Button>
            <Button compact onPress={() => handleToggleSelectAll(false)} disabled={!someSelected}>
              {t.selectNone}
            </Button>
          </View>

          {payableRows.map((row) => (
            <View key={row.payslip_id} style={[styles.card, { borderColor: palette.divider }]}>
              <View style={styles.cardHead}>
                <Checkbox.Android
                  status={selected[row.payslip_id] ? 'checked' : 'unchecked'}
                  accessibilityLabel={row.name}
                  onPress={() =>
                    setSelected((state) => ({
                      ...state,
                      [row.payslip_id]: !state[row.payslip_id],
                    }))
                  }
                />
                <View style={styles.flex}>
                  <Text numberOfLines={1} style={{ color: palette.textPrimary }}>
                    {row.name}
                  </Text>
                  <View style={styles.inline}>
                    <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                      {row.employee_number}
                    </Text>
                    {row.paid_amount > 0 ? (
                      <Chip compact mode="outlined" textStyle={styles.smallChip}>
                        {t.alreadyPaid.replace('{amount}', localeNumber(row.paid_amount))}
                      </Chip>
                    ) : null}
                  </View>
                </View>
              </View>
              <View style={styles.amountRow}>
                <View>
                  <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
                    {t.remaining}
                  </Text>
                  <Text style={{ color: palette.textPrimary }}>
                    {localeNumber(row.balance_remaining)}
                  </Text>
                </View>
                <CommaAmountInput
                  accessibilityLabel={t.amountToPay}
                  value={amounts[row.payslip_id] ?? ''}
                  disabled={!selected[row.payslip_id]}
                  error={Number(amounts[row.payslip_id]) > row.balance_remaining}
                  onChange={(value) =>
                    setAmounts((state) => ({ ...state, [row.payslip_id]: value }))
                  }
                />
              </View>
            </View>
          ))}

          <Divider />
          <Text style={[styles.total, { color: palette.textPrimary }]}>
            {t.totalThisPayment.replace('{amount}', localeNumber(partialTotal))}
          </Text>
        </>
      )}
    </HrDecisionDialog>
  );
}

const styles = StyleSheet.create({
  loading: { paddingVertical: 24 },
  alert: { borderWidth: 1, borderRadius: 8, padding: 12 },
  selectRow: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  card: { borderWidth: 1, borderRadius: 8, padding: 8, gap: 6 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  smallChip: { fontSize: 10 },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingLeft: 40,
  },
  total: { fontFamily: fonts.semiBold, textAlign: 'right' },
});
