import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Chip, Divider, Text } from 'react-native-paper';
import type { FuelVoucherInvoice } from '../../../api/modules/fuelStations/fuelVoucherInvoices/services';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import ReceiptPreviewDialog from '../../accounts/transactions/receipts/ReceiptPreviewDialog';
import { readableDate } from '../../dashboard/format';

const t = dictionary.accountsExtra.billsInvoices.fuelVoucherInvoices;
const tips = dictionary.tooltips;

const money = (value = 0) =>
  (value ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Port of live-repo fuelStation/reports/fuelVoucherInvoices/FuelVoucherInvoicePaymentsPanel.tsx:
// received / balance summary and the receipts already linked to a batch Fuel Voucher invoice.
// Its receipts table becomes cards.
export default function FuelVoucherInvoicePaymentsPanel({
  invoice,
}: {
  invoice: FuelVoucherInvoice;
}) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const [previewReceiptId, setPreviewReceiptId] = useState<number | null>(null);

  const canViewReceipts = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_READ,
    PERMISSIONS.RECEIPTS_READ,
  ]);

  const receipts = invoice.receipts ?? [];
  const isPaid = !!invoice.manually_paid_at || invoice.unpaid_amount <= 0;
  const status = isPaid
    ? { label: invoice.manually_paid_at ? t.markedAsPaid : t.paid, color: palette.success }
    : invoice.paid_amount > 0
      ? { label: t.partiallyPaid, color: palette.warning }
      : { label: t.unpaid, color: palette.textSecondary };

  const line = (label: string, value?: string | null) => (
    <View key={label} style={styles.line}>
      <Text variant="bodySmall" style={[styles.flex, { color: palette.textSecondary }]}>
        {label}
      </Text>
      <Text variant="bodySmall" style={[styles.value, { color: palette.textPrimary }]}>
        {value ?? ''}
      </Text>
    </View>
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.summary}>
        <Text style={{ color: palette.textPrimary }}>{`${t.total}: ${money(invoice.total)}`}</Text>
        <Text style={{ color: palette.textPrimary }}>
          {`${t.received}: ${money(invoice.paid_amount)}`}
        </Text>
        <Text style={[styles.bold, { color: palette.textPrimary }]}>
          {`${t.balance}: ${money(invoice.unpaid_amount)}`}
        </Text>
        <Chip
          compact
          mode="outlined"
          style={{ borderColor: status.color }}
          textStyle={{ color: status.color }}
        >
          {status.label}
        </Chip>
      </View>

      {receipts.length > 0 ? (
        <View
          style={[styles.box, { borderColor: palette.divider, backgroundColor: palette.paper }]}
        >
          {receipts.map((receipt, index) => (
            <View key={receipt.id} style={styles.card}>
              {index > 0 ? <Divider style={styles.divider} /> : null}
              <View style={styles.voucherRow}>
                {canViewReceipts ? (
                  <Pressable
                    accessibilityRole="link"
                    accessibilityHint={tips.viewReceipt}
                    hitSlop={8}
                    onPress={() => setPreviewReceiptId(receipt.id)}
                  >
                    <Text style={[styles.link, { color: palette.primary }]}>
                      {`${t.receipt}: ${receipt.voucherNo ?? ''}`}
                    </Text>
                  </Pressable>
                ) : (
                  <Text style={[styles.bold, { color: palette.textPrimary }]}>
                    {`${t.receipt}: ${receipt.voucherNo ?? ''}`}
                  </Text>
                )}
                {receipt.cancelled_at ? (
                  <Chip
                    compact
                    mode="outlined"
                    icon="cancel"
                    style={{ borderColor: palette.error }}
                    textStyle={{ color: palette.error }}
                    accessibilityHint={format(t.cancelledTip, {
                      date: readableDate(receipt.cancelled_at),
                    })}
                  >
                    {t.cancelled}
                  </Chip>
                ) : null}
              </View>
              {line(t.date, readableDate(receipt.transaction_date))}
              {line(t.receivedInto, receipt.debit_ledger?.name)}
              {line(t.reference, receipt.reference || receipt.narration)}
              {line(t.amount, money(receipt.amount))}
            </View>
          ))}
        </View>
      ) : null}

      {/* Mounted on open so its document sits above the invoice viewer. */}
      {previewReceiptId ? (
        <ReceiptPreviewDialog
          open
          receiptId={previewReceiptId}
          onClose={() => setPreviewReceiptId(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  flex: { flex: 1 },
  summary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 16,
    rowGap: 6,
  },
  bold: { fontFamily: fonts.bold },
  box: { borderWidth: 1, borderRadius: 8, padding: 10, gap: 4 },
  card: { gap: 2 },
  divider: { marginVertical: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  value: { flexShrink: 1, textAlign: 'right' },
  voucherRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  link: { textDecorationLine: 'underline', fontFamily: fonts.medium },
});
