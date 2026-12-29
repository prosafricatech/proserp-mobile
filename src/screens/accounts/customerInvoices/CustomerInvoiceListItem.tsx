import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import type { CustomerInvoice } from '../../../api/modules/accounts/customerInvoices/services';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import CustomerInvoiceItemAction from './CustomerInvoiceItemAction';

const t = dictionary.accountsExtra.billsInvoices.customerInvoices;
const common = dictionary.accountsExtra.billsInvoices.common;
const tips = dictionary.tooltips;

const money = (value: number = 0) =>
  value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Port of live-repo accounts/customerInvoices/CustomerInvoiceListItem.tsx; web tooltips become
// accessibility labels and hints.
export default function CustomerInvoiceListItem({
  invoice,
  onNotice,
}: {
  invoice: CustomerInvoice;
  onNotice: (message: string) => void;
}) {
  const { palette } = useAppTheme();
  // Read once per row: Date.now() is not called while rendering.
  const [now] = useState(() => Date.now());
  const netAmount = invoice.net_amount ?? 0;
  const paidAmount = invoice.paid_amount ?? 0;
  const paymentStatus =
    invoice.manually_paid_at || (netAmount > 0 && paidAmount >= netAmount)
      ? 'paid'
      : paidAmount > 0
        ? 'partial'
        : 'unpaid';
  const isCancelled = !!invoice.cancelled_at;
  const isOverdue =
    !isCancelled &&
    paymentStatus !== 'paid' &&
    !!invoice.due_date &&
    new Date(invoice.due_date).getTime() < now;

  const sourceLabel =
    invoice.source?.type === 'FuelVoucher'
      ? t.sourceFuelVouchers
      : invoice.source?.type === 'ProjectPaymentClaim'
        ? format(t.sourceProjectClaim, { no: invoice.source.no ?? '' }).trim()
        : invoice.source?.no
          ? format(t.sourceSale, { no: invoice.source.no })
          : '';
  const references = [invoice.internal_reference, invoice.customer_reference]
    .filter(Boolean)
    .join(' / ');
  const amount = `${invoice.currency?.code ? `${invoice.currency.code} ` : ''}${money(netAmount)}`;

  const chip = (label: string, hint: string, color?: string) => (
    <Chip
      compact
      mode="outlined"
      style={color ? { borderColor: color } : undefined}
      textStyle={color ? { color } : undefined}
      accessibilityHint={hint}
    >
      {label}
    </Chip>
  );

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <View style={styles.body}>
        <View style={styles.row}>
          <Text
            style={[styles.strong, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.invoiceDate}: ${readableDate(invoice.transaction_date)}`}
          >
            {readableDate(invoice.transaction_date)}
          </Text>
          <Text
            style={[styles.strong, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.invoiceNo}: ${invoice.invoiceNo}`}
          >
            {invoice.invoiceNo}
          </Text>
        </View>

        {invoice.due_date ? (
          <Text
            variant="bodySmall"
            style={{ color: isOverdue ? palette.error : palette.textSecondary }}
            accessibilityHint={isOverdue ? common.overdue : common.dueDate}
          >
            {format(common.due, { date: readableDate(invoice.due_date) })}
          </Text>
        ) : null}

        <View style={styles.chips}>
          {isCancelled
            ? chip(
                common.cancelled,
                invoice.cancel_reason
                  ? format(t.cancelledWithReason, { reason: invoice.cancel_reason })
                  : common.cancelled,
                palette.error
              )
            : null}
          {!isCancelled && paymentStatus === 'paid'
            ? chip(
                common.paid,
                invoice.manually_paid_at ? t.markedAsPaid : t.fullyReceived,
                palette.success
              )
            : null}
          {!isCancelled && paymentStatus === 'partial'
            ? chip(
                common.partiallyPaid,
                format(t.partiallyReceived, { paid: money(paidAmount), net: money(netAmount) }),
                palette.warning
              )
            : null}
          {!isCancelled && paymentStatus === 'unpaid'
            ? chip(common.unpaid, tips.notYetReceivedFromTheCustomer)
            : null}
          {sourceLabel ? (
            <Text
              variant="bodySmall"
              style={{ color: palette.textSecondary }}
              accessibilityLabel={`${tips.sourceDocument}: ${sourceLabel}`}
            >
              {sourceLabel}
            </Text>
          ) : null}
        </View>

        {invoice.stakeholder?.name ? (
          <Text
            numberOfLines={1}
            style={[styles.party, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.customer}: ${invoice.stakeholder.name}`}
          >
            {invoice.stakeholder.name}
          </Text>
        ) : null}

        {references ? (
          <Text
            numberOfLines={1}
            style={{ color: palette.textSecondary }}
            accessibilityLabel={`${tips.internalCustomerReference}: ${references}`}
          >
            {references}
          </Text>
        ) : null}

        <Text
          style={[styles.amount, { color: palette.textPrimary }]}
          accessibilityHint={
            paidAmount > 0
              ? format(t.netWithUnpaid, {
                  net: money(netAmount),
                  unpaid: money(invoice.unpaid_amount),
                })
              : t.netReceivable
          }
        >
          {amount}
        </Text>
      </View>
      <CustomerInvoiceItemAction invoice={invoice} onNotice={onNotice} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 10,
    paddingLeft: 12,
    paddingVertical: 8,
  },
  body: { flex: 1, gap: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  strong: { fontFamily: fonts.semiBold, fontSize: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  party: { fontFamily: fonts.medium },
  amount: { fontFamily: fonts.semiBold, fontSize: 14, textAlign: 'right' },
});
