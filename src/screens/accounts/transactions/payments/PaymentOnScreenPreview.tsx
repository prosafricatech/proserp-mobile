import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { purchaseOrdersApi } from '../../../../api/modules/procurement/purchaseOrders/services';
import type { Organization } from '../../../../auth/types';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../components/common/ScreenState';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import PurchaseOrderOnScreenPreview from '../../../procurement/purchases/PurchaseOrderOnScreenPreview';
import { purchaseOrderKeys } from '../../../procurement/purchases/purchaseOrderQueries';
import RecurringTag, { RECURRING_SOURCE } from '../../recurringTransactions/RecurringTag';
import type { PaymentDetails } from './paymentTypes';

// Port of live-repo accounts/transactions/payments/PaymentOnScreenPreview.tsx. The items table
// becomes one card per line. A line linked to a Purchase Order opens that order's preview.

const t = dictionary.accountsExtra.transactions.paymentPreview;

const twoDecimals = (value: number) =>
  Number(value ?? 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

function currencyTotal(value: number, code: string) {
  try {
    return value.toLocaleString('en-US', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  } catch {
    return `${code} ${twoDecimals(value)}`;
  }
}

type Props = {
  payment: PaymentDetails;
  organization: Organization;
};

export default function PaymentOnScreenPreview({ payment, organization }: Props) {
  const { palette, isDark } = useAppTheme();
  const [linkedOrderId, setLinkedOrderId] = useState<number | null>(null);

  const currencyCode = payment.currency?.code ?? '';
  const mainColor = organization.settings?.main_color || '#2113AD';
  const headerColor = isDark ? '#29f096' : mainColor;
  const contrastText = organization.settings?.contrast_text || '#FFFFFF';
  const totalAmount = payment.items.reduce((total, item) => total + Number(item.amount || 0), 0);
  const costCenters = payment.cost_centers ?? [];

  const meta: { key: string; label: string; value?: string | null; wide?: boolean }[] = [
    { key: 'date', label: t.transactionDate, value: readableDate(payment.transactionDate) },
    { key: 'credit', label: t.fromCredit, value: payment.creditLedgerName },
    ...(costCenters.length > 0
      ? [
          {
            key: 'costCenters',
            label: costCenters.length > 1 ? t.costCenters : t.costCenter,
            value: costCenters.map((costCenter) => costCenter.name).join(', '),
          },
        ]
      : []),
    ...(payment.requisitionNo
      ? [{ key: 'requisition', label: t.requisitionNo, value: payment.requisitionNo }]
      : []),
    ...(payment.creator?.name
      ? [{ key: 'creator', label: t.createdBy, value: payment.creator.name }]
      : []),
    ...(payment.narration
      ? [{ key: 'narration', label: t.narration, value: payment.narration, wide: true }]
      : []),
  ];

  return (
    <View>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: mainColor }]}>
        <Text variant="headlineSmall" style={[styles.title, { color: headerColor }]}>
          {t.title}
        </Text>
        <View style={styles.voucherRow}>
          <Text variant="titleMedium" style={[styles.bold, { color: palette.textPrimary }]}>
            {payment.voucherNo}
          </Text>
          {payment.system_source === RECURRING_SOURCE ? <RecurringTag /> : null}
        </View>
        {payment.reference ? (
          <Text style={{ color: palette.textSecondary }}>
            {format(t.reference, { reference: payment.reference })}
          </Text>
        ) : null}
      </View>

      {payment.cancelled_at ? (
        <View style={[styles.cancelled, { backgroundColor: palette.error }]}>
          <Text style={[styles.bold, styles.onError]}>
            {format(t.cancelledOn, { date: readableDate(payment.cancelled_at, true) })}
          </Text>
          {payment.cancel_reason ? (
            <Text style={styles.onError}>
              {format(t.reason, { reason: payment.cancel_reason })}
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* Metadata */}
      <View style={styles.meta}>
        {meta.map((entry) => (
          <View key={entry.key} style={entry.wide ? styles.metaWide : styles.metaItem}>
            <Text variant="labelMedium" style={{ color: headerColor }}>
              {entry.label}
            </Text>
            <Text style={{ color: palette.textPrimary }}>{entry.value}</Text>
          </View>
        ))}
      </View>

      {/* Items */}
      <View style={[styles.tableHead, { backgroundColor: mainColor }]}>
        <Text style={[styles.headCell, { color: contrastText }]}>{t.accountPaid}</Text>
        <Text style={[styles.headCell, styles.right, { color: contrastText }]}>
          {format(t.amount, { currency: currencyCode })}
        </Text>
      </View>
      {payment.items.map((item, index) => (
        <View
          key={index}
          style={[
            styles.itemCard,
            {
              borderColor: palette.divider,
              backgroundColor: index % 2 === 0 ? palette.paper : palette.background,
            },
          ]}
        >
          <View style={styles.itemTop}>
            <Text style={[styles.bold, styles.flex, { color: palette.textPrimary }]}>
              {index + 1}. {item.debitLedgerName}
            </Text>
            <Text style={[styles.amount, { color: palette.textPrimary }]}>
              {twoDecimals(Number(item.amount))}
            </Text>
          </View>
          <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
            {t.description}
          </Text>
          <Text style={{ color: palette.textPrimary }}>{item.description}</Text>
          {item.relatableNo ? (
            item.relatable_type !== 'bill' && item.relatable_id ? (
              <View style={styles.linkRow}>
                <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                  {t.purchaseOrder}:
                </Text>
                <Button
                  compact
                  mode="text"
                  onPress={() => setLinkedOrderId(item.relatable_id ?? null)}
                  labelStyle={styles.linkLabel}
                >
                  {item.relatableNo}
                </Button>
              </View>
            ) : (
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {item.relatable_type === 'bill' ? t.bill : t.purchaseOrder}: {item.relatableNo}
              </Text>
            )
          ) : null}
        </View>
      ))}

      {/* Total */}
      <View
        style={[
          styles.total,
          { borderColor: palette.divider, backgroundColor: palette.background },
        ]}
      >
        <Text variant="titleMedium" style={[styles.bold, { color: headerColor }]}>
          {t.totalPayment}
        </Text>
        <Text variant="titleMedium" style={[styles.bold, { color: headerColor }]}>
          {currencyTotal(totalAmount, currencyCode)}
        </Text>
      </View>

      {linkedOrderId ? (
        <LinkedPurchaseDialog
          orderId={linkedOrderId}
          organization={organization}
          onClose={() => setLinkedOrderId(null)}
        />
      ) : null}
    </View>
  );
}

// Web LinkedPurchaseDialog: the linked Purchase Order's on-screen preview.
function LinkedPurchaseDialog({
  orderId,
  organization,
  onClose,
}: {
  orderId: number;
  organization: Organization;
  onClose: () => void;
}) {
  const orderQuery = useQuery({
    queryKey: purchaseOrderKeys.details(organization.id, orderId),
    queryFn: () => purchaseOrdersApi.show(orderId),
  });
  const order = orderQuery.data;

  return (
    <FullScreenDialog
      title={order?.orderNo ?? ''}
      closeLabel={dictionary.tooltips.close}
      onDismiss={onClose}
      loading={orderQuery.isPending}
    >
      {orderQuery.isError ? (
        <ErrorState error={orderQuery.error} onRetry={() => void orderQuery.refetch()} />
      ) : null}
      {order ? <PurchaseOrderOnScreenPreview order={order} organization={organization} /> : null}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontFamily: fonts.bold },
  right: { textAlign: 'right' },
  header: {
    alignItems: 'center',
    paddingBottom: 12,
    marginBottom: 16,
    borderBottomWidth: 2,
    gap: 4,
  },
  title: { fontFamily: fonts.bold, textAlign: 'center' },
  voucherRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  cancelled: { borderRadius: 8, padding: 12, marginBottom: 16, gap: 2 },
  onError: { color: '#FFFFFF' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 16, rowGap: 12 },
  metaItem: { width: '50%', paddingRight: 8, gap: 2 },
  metaWide: { width: '100%', gap: 2 },
  tableHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  headCell: { fontFamily: fonts.semiBold, fontSize: 13, flex: 1 },
  itemCard: { borderWidth: StyleSheet.hairlineWidth, padding: 12, gap: 2 },
  itemTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  amount: { fontFamily: fonts.semiBold },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  linkLabel: { marginVertical: 0, marginHorizontal: 4, fontSize: 12 },
  total: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginTop: 16,
  },
});
