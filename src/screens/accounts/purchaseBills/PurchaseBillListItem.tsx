import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import type { PurchaseBill } from '../../../api/modules/procurement/purchaseBills/services';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import PurchaseBillItemAction from './PurchaseBillItemAction';

const t = dictionary.accountsExtra.billsInvoices.supplierBills;
const common = dictionary.accountsExtra.billsInvoices.common;
const tips = dictionary.tooltips;

// Web toLocaleString(undefined, { minimumFractionDigits: 2 }).
const amountText = (value?: number) =>
  (value ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 });

// Port of live-repo accounts/purchaseBills/PurchaseBillListItem.tsx; web tooltips become
// accessibility labels and hints.
export default function PurchaseBillListItem({
  purchaseBill,
  onNotice,
}: {
  purchaseBill: PurchaseBill;
  onNotice: (message: string) => void;
}) {
  const { palette } = useAppTheme();
  // Read once per row: Date.now() is not called while rendering.
  const [now] = useState(() => Date.now());
  const sourceNo =
    purchaseBill.source?.orderNo ||
    purchaseBill.source?.grnNo ||
    purchaseBill.source?.certificateNo ||
    '';

  const paidAmount = purchaseBill.paid_amount ?? 0;
  const netAmount = purchaseBill.net_amount ?? 0;
  const paymentStatus =
    netAmount > 0 && paidAmount >= netAmount ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid';
  // WEB-QUIRK: unlike Customer Invoices, a cancelled bill still shows as overdue.
  const isOverdue =
    paymentStatus !== 'paid' &&
    !!purchaseBill.due_date &&
    new Date(purchaseBill.due_date).getTime() < now;
  const references = [purchaseBill.internal_reference, purchaseBill.supplier_reference]
    .filter(Boolean)
    .join(' / ');
  const costCenters = purchaseBill.cost_centers ?? [];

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
            accessibilityLabel={`${tips.billDate}: ${readableDate(purchaseBill.transaction_date)}`}
          >
            {readableDate(purchaseBill.transaction_date)}
          </Text>
          <Text
            style={[styles.strong, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.billNo}: ${purchaseBill.invoiceNo}`}
          >
            {purchaseBill.invoiceNo}
          </Text>
        </View>

        {purchaseBill.due_date ? (
          <Text
            variant="bodySmall"
            style={{ color: isOverdue ? palette.error : palette.textSecondary }}
            accessibilityHint={isOverdue ? common.overdue : common.dueDate}
          >
            {format(common.due, { date: readableDate(purchaseBill.due_date) })}
          </Text>
        ) : null}

        <View style={styles.chips}>
          {purchaseBill.cancelled_at
            ? chip(
                common.cancelled,
                purchaseBill.cancel_reason || t.cancelledFallback,
                palette.error
              )
            : null}
          {!purchaseBill.cancelled_at && paymentStatus === 'paid'
            ? chip(common.paid, tips.fullyPaidToTheSupplier, palette.success)
            : null}
          {!purchaseBill.cancelled_at && paymentStatus === 'partial'
            ? chip(
                common.partiallyPaid,
                format(t.partiallyPaidHint, {
                  paid: amountText(paidAmount),
                  net: amountText(netAmount),
                }),
                palette.warning
              )
            : null}
          {!purchaseBill.cancelled_at && paymentStatus === 'unpaid'
            ? chip(common.unpaid, tips.notYetPaidToTheSupplier)
            : null}
          {sourceNo ? (
            <Text
              variant="bodySmall"
              style={{ color: palette.textSecondary }}
              accessibilityLabel={`${tips.sourceDocument}: ${sourceNo}`}
            >
              {sourceNo}
            </Text>
          ) : null}
        </View>

        {purchaseBill.stakeholder?.name ? (
          <Text
            numberOfLines={1}
            style={[styles.party, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.supplier}: ${purchaseBill.stakeholder.name}`}
          >
            {purchaseBill.stakeholder.name}
          </Text>
        ) : null}

        {costCenters.length ? (
          <View style={styles.chips}>
            {costCenters.map((costCenter) => (
              <Chip key={costCenter.id} compact textStyle={styles.costCenter}>
                {costCenter.name}
              </Chip>
            ))}
          </View>
        ) : null}

        {references ? (
          <Text
            numberOfLines={1}
            style={{ color: palette.textPrimary }}
            accessibilityLabel={`${tips.internalSupplierReference}: ${references}`}
          >
            {references}
          </Text>
        ) : null}

        <Text
          style={[styles.amount, { color: palette.textPrimary }]}
          accessibilityLabel={`${tips.netPayable}: ${amountText(purchaseBill.net_amount)}`}
        >
          {amountText(purchaseBill.net_amount)}
        </Text>
      </View>
      <PurchaseBillItemAction purchaseBill={purchaseBill} onNotice={onNotice} />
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
  costCenter: { fontSize: 12 },
  amount: { fontFamily: fonts.semiBold, fontSize: 14, textAlign: 'right' },
});
