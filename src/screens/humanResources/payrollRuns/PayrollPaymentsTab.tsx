import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  payrollRunsApi,
  type PayrollPaymentRow,
} from '../../../api/modules/humanResources/payrollRuns/services';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import { formatMoney } from '../payroll/payrollUtils';
import PayrollPaymentViewEditDialog from './PayrollPaymentViewEditDialog';
import { payrollRunKeys, useOrganizationId } from './payrollRunShared';

const t = dictionary.hr.payrollRuns.payments;

export type { PayrollPaymentRow };

type Props = {
  payments: PayrollPaymentRow[];
  payrollRunId: number;
  emptyMessage: string;
  canReverse: boolean;
  canEdit: boolean;
  onNotice: (message: string) => void;
};

// Port of live-repo humanResources/payrollRuns/PayrollPaymentsTab.tsx, shared by the
// "Payments" and "Payable Settlements" tabs. The web table becomes one card per payment.
export default function PayrollPaymentsTab({
  payments,
  payrollRunId,
  emptyMessage,
  canReverse,
  canEdit,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const orgId = useOrganizationId();
  const queryClient = useQueryClient();
  const [viewingPaymentId, setViewingPaymentId] = useState<number | null>(null);
  const [reversing, setReversing] = useState<PayrollPaymentRow | null>(null);

  // ---- Reverse ----
  const {
    mutate: reverse,
    isPending,
    variables: reversingPaymentId,
  } = useMutation({
    mutationFn: (paymentId: number) =>
      payrollRunsApi.reversePayment({ id: payrollRunId, payment_id: paymentId }),
    onSuccess: (response) => {
      onNotice(response?.message || t.paymentReversed);
      queryClient.invalidateQueries({ queryKey: payrollRunKeys.list(orgId) });
      queryClient.invalidateQueries({ queryKey: payrollRunKeys.detail(orgId, payrollRunId) });
      queryClient.invalidateQueries({ queryKey: payrollRunKeys.payments(orgId, payrollRunId) });
      queryClient.invalidateQueries({ queryKey: payrollRunKeys.payBalances(orgId, payrollRunId) });
      queryClient.invalidateQueries({
        queryKey: payrollRunKeys.payableSummary(orgId, payrollRunId),
      });
    },
    onError: (error) => onNotice(getErrorMessage(error)),
  });

  return (
    <>
      {viewingPaymentId ? (
        <PayrollPaymentViewEditDialog
          onClose={() => setViewingPaymentId(null)}
          payrollRunId={payrollRunId}
          paymentId={viewingPaymentId}
          canEdit={canEdit}
          canRemove={canReverse}
          onNotice={onNotice}
        />
      ) : null}

      {payments.length === 0 ? (
        <Text style={[styles.empty, { color: palette.textSecondary }]}>{emptyMessage}</Text>
      ) : (
        payments.map((payment) => (
          <View key={payment.id} style={[styles.card, { borderColor: palette.divider }]}>
            <View style={styles.flex}>
              <Text
                style={[styles.voucher, { color: palette.textPrimary }]}
                accessibilityLabel={t.voucher}
              >
                {payment.voucher_no}
              </Text>
              <Text
                variant="bodySmall"
                style={{ color: palette.textSecondary }}
                accessibilityLabel={t.date}
              >
                {readableDate(payment.transaction_date, false)}
              </Text>
              <Text style={{ color: palette.textPrimary }} accessibilityLabel={t.narration}>
                {payment.narration}
              </Text>
              <Text
                style={[styles.amount, { color: palette.textPrimary }]}
                accessibilityLabel={t.amount}
              >
                {formatMoney(payment.amount)}
              </Text>
            </View>
            <View style={styles.actions}>
              <IconButton
                icon="eye-outline"
                size={20}
                iconColor={palette.primary}
                accessibilityLabel={dictionary.tooltips.view}
                onPress={() => setViewingPaymentId(payment.id)}
              />
              {canReverse ? (
                <IconButton
                  icon="replay"
                  size={20}
                  iconColor={palette.warning}
                  accessibilityLabel={dictionary.tooltips.reverse}
                  disabled={isPending && reversingPaymentId === payment.id}
                  onPress={() => setReversing(payment)}
                />
              ) : null}
            </View>
          </View>
        ))
      )}

      <ConfirmDialog
        visible={!!reversing}
        title={t.reverseTitle}
        message={
          reversing
            ? t.reverseContent
                .replace('{voucher}', reversing.voucher_no)
                .replace('{amount}', formatMoney(reversing.amount))
            : ''
        }
        confirmLabel={dictionary.dashboard.yes}
        onCancel={() => setReversing(null)}
        onConfirm={() => {
          if (reversing) reverse(reversing.id);
          setReversing(null);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  empty: { paddingVertical: 12 },
  flex: { flex: 1, gap: 2 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  voucher: { fontFamily: fonts.semiBold },
  amount: { fontFamily: fonts.semiBold, textAlign: 'right' },
  actions: { flexDirection: 'row' },
});
