import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Checkbox, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  payrollRunsApi,
  type PayableRow,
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

const t = dictionary.hr.payrollRuns.payPayables;

type Props = {
  onClose: () => void;
  payrollRunId: number;
  onSuccess?: () => void;
  onNotice: (message: string) => void;
};

const rowKey = (row: PayableRow) => `${row.payable_type}:${row.type_id}`;

// Port of live-repo humanResources/payrollRuns/PayPayablesDialog.tsx: settles what this run
// accrued per deduction / employer-contribution type (NSSF, PAYE, …), separately from
// paying employees. Mounted only while open (web resets its state on open).
export default function PayPayablesDialog({ onClose, payrollRunId, onSuccess, onNotice }: Props) {
  const { palette } = useAppTheme();
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();
  const ledgerOptions = useRunLedgerOptions(null, true);

  const [creditLedgerId, setCreditLedgerId] = useState(0);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [transactionDate, setTransactionDate] = useState(dayjs().toISOString());
  const [errorMessage, setErrorMessage] = useState('');

  // ---- Payable summary ----
  const { data, isLoading } = useQuery({
    queryKey: payrollRunKeys.payableSummary(orgId, payrollRunId),
    queryFn: () => payrollRunsApi.payableSummary(payrollRunId),
  });
  const payableRows = useMemo(() => (data?.data || []).filter((row) => row.remaining > 0), [data]);

  const [seededFrom, setSeededFrom] = useState<typeof data>(undefined);
  if (data !== seededFrom) {
    setSeededFrom(data);
    if (payableRows.length > 0) {
      const nextSelected: Record<string, boolean> = {};
      const nextAmounts: Record<string, string> = {};
      payableRows.forEach((row) => {
        nextSelected[rowKey(row)] = true;
        nextAmounts[rowKey(row)] = String(row.remaining);
      });
      setSelected(nextSelected);
      setAmounts(nextAmounts);
    }
  }

  // ---- Settle ----
  const { mutate: settle, isPending } = useMutation({
    mutationFn: () =>
      payrollRunsApi.payPayables({
        id: payrollRunId,
        credit_ledger_id: creditLedgerId,
        settlements: payableRows
          .filter((row) => selected[rowKey(row)])
          .map((row) => ({
            payable_type: row.payable_type,
            type_id: row.type_id,
            amount: Number(amounts[rowKey(row)] || 0),
          }))
          .filter((entry) => entry.amount > 0),
        transaction_date: transactionDate || undefined,
      }),
    onSuccess: (response) => {
      onNotice(response?.message || t.recorded);
      queryClient.invalidateQueries({
        queryKey: payrollRunKeys.payableSummary(orgId, payrollRunId),
      });
      onSuccess?.();
      onClose();
    },
    onError: (error) => setErrorMessage(getErrorMessage(error)),
  });

  const total = payableRows
    .filter((row) => selected[rowKey(row)])
    .reduce((sum, row) => sum + Number(amounts[rowKey(row)] || 0), 0);
  const isValid =
    creditLedgerId > 0 &&
    payableRows.some((row) => selected[rowKey(row)] && Number(amounts[rowKey(row)]) > 0);

  const figure = (label: string, value: number) => (
    <View>
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={{ color: palette.textPrimary }}>{localeNumber(value)}</Text>
    </View>
  );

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
          label: t.settle,
          color: palette.success,
          disabled: !isValid || payableRows.length === 0,
          onPress: () => settle(),
        },
      ]}
    >
      <View style={[styles.alert, { borderColor: palette.info }]}>
        <Text style={{ color: palette.textPrimary }}>{t.info}</Text>
      </View>
      <SelectInput
        label={t.bankOrCash}
        options={ledgerOptions}
        value={creditLedgerId ? String(creditLedgerId) : ''}
        onChange={(option) => setCreditLedgerId(Number(option.value) || 0)}
      />
      <DateTimeInput
        label={t.settlementDate}
        value={transactionDate || null}
        onChange={(value) => setTransactionDate(value || '')}
      />

      {isLoading ? (
        <ActivityIndicator style={styles.loading} />
      ) : payableRows.length === 0 ? (
        <View style={[styles.alert, { borderColor: palette.success }]}>
          <Text style={{ color: palette.textPrimary }}>{t.nothingOutstanding}</Text>
        </View>
      ) : (
        payableRows.map((row) => (
          <View key={rowKey(row)} style={[styles.card, { borderColor: palette.divider }]}>
            <View style={styles.cardHead}>
              <Checkbox.Android
                status={selected[rowKey(row)] ? 'checked' : 'unchecked'}
                accessibilityLabel={row.label}
                onPress={() =>
                  setSelected((state) => ({ ...state, [rowKey(row)]: !state[rowKey(row)] }))
                }
              />
              <View style={styles.flex}>
                <Text numberOfLines={1} style={{ color: palette.textPrimary }}>
                  {row.label}
                </Text>
                <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                  {row.payable_type === 'deduction' ? t.deduction : t.employerContribution}
                </Text>
              </View>
            </View>
            <View style={styles.amountRow}>
              {figure(t.accrued, row.accrued)}
              {figure(t.remaining, row.remaining)}
              <CommaAmountInput
                accessibilityLabel={t.amountToPay}
                value={amounts[rowKey(row)] ?? ''}
                disabled={!selected[rowKey(row)]}
                error={Number(amounts[rowKey(row)]) > row.remaining}
                onChange={(value) => setAmounts((state) => ({ ...state, [rowKey(row)]: value }))}
              />
            </View>
          </View>
        ))
      )}

      {payableRows.length > 0 ? (
        <Text style={[styles.total, { color: palette.textPrimary }]}>
          {t.totalThisPayment.replace('{amount}', localeNumber(total))}
        </Text>
      ) : null}
    </HrDecisionDialog>
  );
}

const styles = StyleSheet.create({
  loading: { paddingVertical: 24 },
  alert: { borderWidth: 1, borderRadius: 8, padding: 12 },
  flex: { flex: 1 },
  card: { borderWidth: 1, borderRadius: 8, padding: 8, gap: 6 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingLeft: 40,
  },
  total: { fontFamily: fonts.semiBold, textAlign: 'right' },
});
