import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Appbar,
  Button,
  IconButton,
  Modal,
  Portal,
  Snackbar,
  Text,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getErrorMessage } from '../../../api/client';
import {
  payrollRunsApi,
  type PaymentDetail,
  type PaymentItem,
} from '../../../api/modules/humanResources/payrollRuns/services';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { formatMoney } from '../payroll/payrollUtils';
import CommaAmountInput from './CommaAmountInput';
import { payrollRunKeys, useOrganizationId, useRunLedgerOptions } from './payrollRunShared';

const t = dictionary.hr.payrollRuns.paymentView;

const CREDIT_LEDGER_GROUPS = [
  'Current Assets',
  'Current Liabilities',
  'Cash and Cash Equivalents',
  'Banks',
  'Accounts Payable',
  'Accounts Receivable',
];

type Props = {
  onClose: () => void;
  payrollRunId: number;
  paymentId: number;
  canEdit: boolean;
  canRemove: boolean;
  onNotice: (message: string) => void;
};

// Port of live-repo humanResources/payrollRuns/PayrollPaymentViewEditDialog.tsx: view one
// payroll payment (employee net pay or payable settlement); edit its date / narration /
// credit ledger and line amounts, or remove a line (removing the last line deletes it).
export default function PayrollPaymentViewEditDialog({
  onClose,
  payrollRunId,
  paymentId,
  canEdit,
  canRemove,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [transactionDate, setTransactionDate] = useState('');
  const [narration, setNarration] = useState('');
  const [creditLedgerId, setCreditLedgerId] = useState(0);
  const [amounts, setAmounts] = useState<Record<number, string>>({});
  const [removing, setRemoving] = useState<PaymentItem | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const ledgerOptions = useRunLedgerOptions(CREDIT_LEDGER_GROUPS, isEditing);

  // ---- Payment detail ----
  const { data, isFetching } = useQuery({
    queryKey: payrollRunKeys.paymentDetail(orgId, payrollRunId, paymentId),
    queryFn: () => payrollRunsApi.paymentDetail({ id: payrollRunId, paymentId }),
  });
  const items: PaymentItem[] = data?.items || [];
  const isPayableSettlement = data?.type === 'payable_settlement';

  // Re-seed the editable copy whenever the detail (re)loads (web effect on data).
  const [seededFrom, setSeededFrom] = useState<PaymentDetail | undefined>(undefined);
  if (data && data !== seededFrom) {
    setSeededFrom(data);
    setTransactionDate(data.transaction_date ? dayjs(data.transaction_date).toISOString() : '');
    setNarration(data.narration || '');
    setCreditLedgerId(data.credit_ledger_id || 0);
    const nextAmounts: Record<number, string> = {};
    (data.items || []).forEach((item) => {
      nextAmounts[item.journal_id] = String(item.amount);
    });
    setAmounts(nextAmounts);
  }

  const invalidatePaymentQueries = () => {
    queryClient.invalidateQueries({ queryKey: payrollRunKeys.list(orgId) });
    queryClient.invalidateQueries({ queryKey: payrollRunKeys.detail(orgId, payrollRunId) });
    queryClient.invalidateQueries({ queryKey: payrollRunKeys.payments(orgId, payrollRunId) });
    queryClient.invalidateQueries({
      queryKey: payrollRunKeys.paymentDetail(orgId, payrollRunId, paymentId),
    });
    queryClient.invalidateQueries({ queryKey: payrollRunKeys.payBalances(orgId, payrollRunId) });
    queryClient.invalidateQueries({
      queryKey: payrollRunKeys.payableSummary(orgId, payrollRunId),
    });
  };

  // ---- Save ----
  const { mutate: save, isPending } = useMutation({
    mutationFn: () =>
      payrollRunsApi.updatePayment({
        id: payrollRunId,
        paymentId,
        transaction_date: transactionDate || undefined,
        narration: narration || undefined,
        credit_ledger_id: creditLedgerId || undefined,
        items: items.map((item) => ({
          journal_id: item.journal_id,
          amount: Number(amounts[item.journal_id] || item.amount),
        })),
      }),
    onSuccess: (response) => {
      onNotice(response?.message || t.updated);
      invalidatePaymentQueries();
      setIsEditing(false);
    },
    onError: (error) => setErrorMessage(getErrorMessage(error)),
  });

  // ---- Remove a line ----
  const { mutate: removeItem, isPending: isRemoving } = useMutation({
    mutationFn: (journalId: number) =>
      payrollRunsApi.removePaymentItem({ id: payrollRunId, paymentId, journal_id: journalId }),
    onSuccess: () => {
      onNotice(t.itemRemoved);
      invalidatePaymentQueries();
      // Removing the only remaining line deletes the payment itself: nothing left to view.
      if (items.length <= 1) onClose();
    },
    onError: (error) => setErrorMessage(getErrorMessage(error)),
  });

  const total = items.reduce(
    (sum, item) => sum + Number(amounts[item.journal_id] ?? item.amount),
    0
  );

  const removeMessage = (item: PaymentItem) =>
    items.length <= 1
      ? t.removeLastContent
      : t.removeContent
          .replace('{name}', String(isPayableSettlement ? item.label : item.employee_name))
          .replace('{amount}', formatMoney(item.amount));

  const caption = (label: string, value?: string) => (
    <View style={styles.field}>
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
    </View>
  );

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onClose}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={data?.voucher_no || t.payment} />
            <Appbar.Action icon="close" accessibilityLabel={t.close} onPress={onClose} />
          </Appbar.Header>

          {isFetching ? (
            <ActivityIndicator style={styles.loading} />
          ) : (
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
              {isEditing ? (
                <>
                  <DateTimeInput
                    label={t.transactionDateTime}
                    value={transactionDate || null}
                    onChange={(value) => setTransactionDate(value || '')}
                  />
                  <SelectInput
                    label={t.bankOrCash}
                    options={ledgerOptions}
                    value={creditLedgerId ? String(creditLedgerId) : ''}
                    onChange={(option) => setCreditLedgerId(Number(option.value) || 0)}
                  />
                  <TextInput
                    mode="outlined"
                    label={t.narration}
                    multiline
                    numberOfLines={2}
                    value={narration}
                    onChangeText={setNarration}
                    style={{ backgroundColor: palette.paper }}
                  />
                </>
              ) : (
                <>
                  {caption(
                    t.transactionDate,
                    dayjs(data?.transaction_date).format('DD MMM YYYY, HH:mm')
                  )}
                  {caption(t.reference, data?.reference)}
                  {caption(t.narration, data?.narration)}
                </>
              )}

              <View style={[styles.table, { borderColor: palette.divider }]}>
                <View style={[styles.tableRow, { borderColor: palette.divider }]}>
                  <Text style={[styles.flex, styles.head, { color: palette.textPrimary }]}>
                    {isPayableSettlement ? t.payableType : t.employee}
                  </Text>
                  <Text style={[styles.amount, styles.head, { color: palette.textPrimary }]}>
                    {t.amount}
                  </Text>
                  {isEditing && canRemove ? <View style={styles.removeCell} /> : null}
                </View>
                {items.map((item) => (
                  <View
                    key={item.journal_id}
                    style={[styles.tableRow, { borderColor: palette.divider }]}
                  >
                    <Text style={[styles.flex, { color: palette.textPrimary }]}>
                      {isPayableSettlement ? item.label : item.employee_name}
                    </Text>
                    {isEditing ? (
                      <CommaAmountInput
                        accessibilityLabel={t.amount}
                        value={amounts[item.journal_id] ?? ''}
                        onChange={(value) =>
                          setAmounts((state) => ({ ...state, [item.journal_id]: value }))
                        }
                      />
                    ) : (
                      <Text style={[styles.amount, { color: palette.textPrimary }]}>
                        {formatMoney(item.amount)}
                      </Text>
                    )}
                    {isEditing && canRemove ? (
                      <IconButton
                        icon="delete-outline"
                        size={18}
                        iconColor={palette.error}
                        accessibilityLabel={dictionary.tooltips.remove}
                        disabled={isRemoving}
                        onPress={() => setRemoving(item)}
                        style={styles.removeCell}
                      />
                    ) : null}
                  </View>
                ))}
              </View>
              <Text style={[styles.total, { color: palette.textPrimary }]}>
                {t.total.replace('{amount}', formatMoney(total))}
              </Text>
            </ScrollView>
          )}

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={onClose} disabled={isPending}>
              {t.close}
            </Button>
            {canEdit && !isEditing ? (
              <Button mode="outlined" onPress={() => setIsEditing(true)}>
                {t.edit}
              </Button>
            ) : null}
            {isEditing ? (
              <Button
                mode="contained"
                loading={isPending}
                disabled={isPending}
                onPress={() => save()}
              >
                {t.save}
              </Button>
            ) : null}
          </View>
        </SafeAreaView>

        <ConfirmDialog
          visible={!!removing}
          title={t.removeTitle}
          message={removing ? removeMessage(removing) : ''}
          confirmLabel={dictionary.dashboard.yes}
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            if (removing) removeItem(removing.journal_id);
            setRemoving(null);
          }}
        />
        <Snackbar visible={!!errorMessage} onDismiss={() => setErrorMessage('')} duration={4000}>
          {errorMessage}
        </Snackbar>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  loading: { paddingVertical: 32 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  field: { gap: 2 },
  table: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  head: { fontFamily: fonts.semiBold },
  amount: { minWidth: 110, textAlign: 'right' },
  removeCell: { width: 36, margin: 0 },
  total: { fontFamily: fonts.semiBold, textAlign: 'right' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
});
