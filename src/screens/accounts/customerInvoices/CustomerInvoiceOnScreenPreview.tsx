import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Chip, Divider, Text } from 'react-native-paper';
import type { CustomerInvoiceDetails } from '../../../api/modules/accounts/customerInvoices/services';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import ReportNotice from '../../pos/reports/shared/ReportNotice';
import ReceiptPreviewDialog from '../transactions/receipts/ReceiptPreviewDialog';
import { lineAmount, lineDescription, lineUnitSymbol } from './customerInvoiceHtml';

const t = dictionary.accountsExtra.billsInvoices.invoicePreview;
const common = dictionary.accountsExtra.billsInvoices.common;
const tips = dictionary.tooltips;

const money = (value = 0) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Web shows the IPC line's adjustment_type capitalised; known types are translated.
const adjustmentTypeLabel = (type?: string) =>
  type === 'addition' ? t.addition : type === 'deduction' ? t.deduction : (type ?? '');

// Port of live-repo accounts/customerInvoices/CustomerInvoiceOnScreenPreview.tsx; its tables
// become cards. A receipt's voucher number opens the receipt document (ReceiptPreviewDialog).
export default function CustomerInvoiceOnScreenPreview({
  invoice,
}: {
  invoice: CustomerInvoiceDetails;
}) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  // Seeing this invoice (gated on AccountsTransactions:Read) does not imply seeing full Receipt
  // details: only those who hold that permission get the voucher number as a link.
  const canViewReceipts = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_READ,
    PERMISSIONS.RECEIPTS_READ,
  ]);
  const [previewReceiptId, setPreviewReceiptId] = useState<number | null>(null);
  const headerColor = palette.primary;

  const currencyCode = invoice.currency?.code ? `${invoice.currency.code} ` : '';
  const items = invoice.items ?? [];
  const receipts = invoice.receipts ?? [];
  const journalVouchers = invoice.journal_vouchers ?? [];
  const showQuantities = items.some((item) => item.quantity != null);
  const sourceNo = invoice.source?.claimNo || '';

  const meta = (label: string, value?: string | null) => (
    <View key={label} style={styles.meta}>
      <Text variant="labelMedium" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={{ color: palette.textPrimary }}>{value ?? ''}</Text>
    </View>
  );
  const box = [styles.box, { borderColor: palette.divider, backgroundColor: palette.background }];
  const sectionTitle = (title: string) => (
    <Text style={[styles.sectionTitle, { color: headerColor }]}>{title}</Text>
  );
  const line = (label: string, value: string, emphasis?: 'strong' | 'bold') => (
    <View key={label} style={styles.line}>
      <Text
        style={[
          styles.flex,
          emphasis && styles.strong,
          {
            color:
              emphasis === 'strong'
                ? headerColor
                : emphasis === 'bold'
                  ? palette.textPrimary
                  : palette.textSecondary,
          },
        ]}
      >
        {label}
      </Text>
      <Text
        style={[
          emphasis && styles.strong,
          { color: emphasis === 'strong' ? headerColor : palette.textPrimary },
        ]}
      >
        {value}
      </Text>
    </View>
  );
  const cancelledChip = (hint: string) => (
    <Chip
      compact
      mode="outlined"
      icon="cancel"
      style={{ borderColor: palette.error }}
      textStyle={{ color: palette.error }}
      accessibilityHint={hint}
    >
      {common.cancelled}
    </Chip>
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: headerColor }]}>{t.title}</Text>
        <Text style={[styles.number, { color: palette.textPrimary }]}>{invoice.invoiceNo}</Text>
      </View>

      {invoice.cancelled_at ? (
        <ReportNotice
          severity="error"
          message={format(t.cancelledNotice, {
            date: readableDate(invoice.cancelled_at),
            by: invoice.cancelled_by?.name
              ? format(t.cancelledBy, { name: invoice.cancelled_by.name })
              : '',
            reason: invoice.cancel_reason
              ? format(t.cancelledReason, { reason: invoice.cancel_reason })
              : '',
          })}
        />
      ) : null}

      <View style={styles.metaGrid}>
        {meta(t.invoiceDate, readableDate(invoice.transaction_date))}
        {invoice.due_date ? meta(t.dueDate, readableDate(invoice.due_date)) : null}
        {meta(t.customer, invoice.stakeholder?.name)}
        {sourceNo
          ? meta(
              t.projectPaymentClaim,
              `${sourceNo}${invoice.source?.project?.name ? ` - ${invoice.source.project.name}` : ''}`
            )
          : null}
        {invoice.internal_reference ? meta(t.internalReference, invoice.internal_reference) : null}
        {invoice.customer_reference ? meta(t.customerReference, invoice.customer_reference) : null}
        {meta(t.preparedBy, invoice.creator?.name)}
      </View>

      {items.length ? (
        <>
          {sectionTitle(t.items)}
          <View style={box}>
            {items.map((item, index) => (
              <View key={item.id ?? index} style={styles.card}>
                {index > 0 ? <Divider style={styles.divider} /> : null}
                <Text style={[styles.strong, { color: palette.textPrimary }]}>
                  {lineDescription(item)}
                  {item.kind === 'adjustment' ? (
                    <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                      {` (${adjustmentTypeLabel(item.adjustment_type)})`}
                    </Text>
                  ) : null}
                </Text>
                {showQuantities ? (
                  <>
                    {line(
                      t.qty,
                      item.quantity != null
                        ? `${item.quantity}${lineUnitSymbol(item) ? ` ${lineUnitSymbol(item)}` : ''}`
                        : ''
                    )}
                    {line(t.rate, item.rate != null ? money(item.rate) : '')}
                  </>
                ) : null}
                {line(t.amount, money(lineAmount(item)))}
              </View>
            ))}
          </View>
        </>
      ) : null}

      <View style={box}>
        {line(t.amount, `${currencyCode}${money(invoice.amount)}`)}
        {invoice.adjustment_amount
          ? line(t.adjustments, `${currencyCode}${money(invoice.adjustment_amount)}`)
          : null}
        {invoice.vat_amount ? line(t.vat, `${currencyCode}${money(invoice.vat_amount)}`) : null}
        <Divider style={styles.divider} />
        {line(t.netReceivable, `${currencyCode}${money(invoice.net_amount)}`, 'strong')}
        {invoice.paid_amount
          ? line(t.received, `${currencyCode}${money(invoice.paid_amount)}`)
          : null}
        {invoice.paid_amount || invoice.manually_paid_at
          ? line(t.balanceDue, `${currencyCode}${money(invoice.unpaid_amount)}`, 'bold')
          : null}
      </View>

      {invoice.narration ? (
        <>
          {sectionTitle(t.narration)}
          <View style={box}>
            <Text style={[styles.centerText, { color: palette.textPrimary }]}>
              {invoice.narration}
            </Text>
          </View>
        </>
      ) : null}

      {invoice.terms_and_instructions ? (
        <>
          {sectionTitle(t.termsAndInstructions)}
          <Text variant="bodyMedium" style={[styles.centerText, { color: palette.textPrimary }]}>
            {invoice.terms_and_instructions}
          </Text>
        </>
      ) : null}

      {receipts.length ? (
        <>
          {sectionTitle(t.receipts)}
          <View style={box}>
            {receipts.map((receipt, index) => (
              <View key={receipt.id} style={styles.card}>
                {index > 0 ? <Divider style={styles.divider} /> : null}
                <View style={styles.voucherRow}>
                  {canViewReceipts ? (
                    <Pressable
                      accessibilityRole="link"
                      accessibilityHint={tips.viewReceipt}
                      onPress={() => setPreviewReceiptId(receipt.id)}
                    >
                      <Text style={[styles.link, { color: palette.primary }]}>
                        {receipt.voucherNo}
                      </Text>
                    </Pressable>
                  ) : (
                    <Text style={[styles.strong, { color: palette.textPrimary }]}>
                      {receipt.voucherNo}
                    </Text>
                  )}
                  {receipt.cancelled_at
                    ? cancelledChip(
                        format(t.receiptCancelledHint, {
                          date: readableDate(receipt.cancelled_at),
                        })
                      )
                    : null}
                </View>
                {line(t.date, readableDate(receipt.transaction_date))}
                {line(t.receivedInto, receipt.debit_ledger?.name ?? '')}
                {line(t.reference, receipt.reference || receipt.narration || '')}
                {line(t.amount, money(receipt.amount))}
              </View>
            ))}
          </View>
        </>
      ) : null}

      {journalVouchers.length ? (
        <>
          {sectionTitle(t.journalVouchers)}
          <View style={box}>
            {journalVouchers.map((voucher, index) => (
              <View key={voucher.id} style={styles.card}>
                {index > 0 ? <Divider style={styles.divider} /> : null}
                <View style={styles.voucherRow}>
                  <Text style={[styles.strong, { color: palette.textPrimary }]}>
                    {voucher.voucherNo}
                  </Text>
                  {voucher.cancelled_at
                    ? cancelledChip(
                        format(t.voucherCancelledHint, {
                          date: readableDate(voucher.cancelled_at),
                        })
                      )
                    : null}
                </View>
                {line(t.date, readableDate(voucher.transaction_date))}
                {line(t.reference, voucher.reference || voucher.narration || '')}
                {line(t.amount, money(voucher.amount))}
              </View>
            ))}
          </View>
        </>
      ) : null}

      {/* Mounted on open so its document sits above this dialog. */}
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
  wrap: { gap: 12 },
  flex: { flex: 1 },
  header: { alignItems: 'center', gap: 4 },
  title: { fontFamily: fonts.bold, fontSize: 22, textAlign: 'center' },
  number: { fontFamily: fonts.bold, fontSize: 17 },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  meta: { flexBasis: '50%', paddingRight: 8, gap: 2 },
  sectionTitle: { fontFamily: fonts.semiBold, fontSize: 17, textAlign: 'center', marginTop: 4 },
  box: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 6 },
  card: { gap: 4 },
  divider: { marginVertical: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  strong: { fontFamily: fonts.bold },
  centerText: { textAlign: 'center', lineHeight: 22 },
  voucherRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  link: { textDecorationLine: 'underline', fontFamily: fonts.medium },
});
