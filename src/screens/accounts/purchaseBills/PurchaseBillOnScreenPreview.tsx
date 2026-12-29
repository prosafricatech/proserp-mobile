import React, { useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Badge, Chip, Divider, Icon, IconButton, Text } from 'react-native-paper';
import type { PurchaseBill } from '../../../api/modules/procurement/purchaseBills/services';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import PaymentPreviewDialog from '../transactions/payments/PaymentPreviewDialog';
import { purchaseBillSourceNo } from './purchaseBillHtml';

const t = dictionary.procurementExtra.grns.bill;
const tips = dictionary.tooltips;

const money = (value = 0) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Props = {
  bill: PurchaseBill;
  // Scrolls the dialog to a y offset inside this preview (the attachments badge).
  onScrollTo?: (y: number) => void;
};

// Port of live-repo accounts/purchaseBills/PurchaseBillOnScreenPreview.tsx; its tables become
// cards. A voucher number opens the payment document (PaymentPreviewDialog, as on web).
export default function PurchaseBillOnScreenPreview({ bill, onScrollTo }: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  // Seeing the bill does not imply seeing full payment details (web canViewPayments): only those
  // who hold that permission get the voucher number as a link.
  const canViewPayments = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_READ,
    PERMISSIONS.PAYMENTS_READ,
  ]);
  const [previewPaymentId, setPreviewPaymentId] = useState<number | null>(null);
  const attachmentsY = useRef(0);
  const headerColor = palette.primary;

  const sourceNo = purchaseBillSourceNo(bill);
  const items = bill.items ?? [];
  const adjustments = bill.adjustments ?? [];
  const payments = bill.payments ?? [];
  const attachments = bill.attachments ?? [];
  const withQuantity = items.some((item) => item.quantity != null);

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
  const line = (label: string, value: string, strong = false) => (
    <View key={label} style={styles.line}>
      <Text style={[styles.flex, { color: strong ? headerColor : palette.textSecondary }]}>
        {label}
      </Text>
      <Text
        style={[strong && styles.strong, { color: strong ? headerColor : palette.textPrimary }]}
      >
        {value}
      </Text>
    </View>
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: headerColor }]}>{t.title}</Text>
        <Text style={[styles.number, { color: palette.textPrimary }]}>{bill.invoiceNo}</Text>
        {attachments.length > 0 ? (
          <View style={styles.attachmentsBadge}>
            <IconButton
              icon="paperclip"
              size={20}
              accessibilityLabel={format(t.attachmentsHint, { count: attachments.length })}
              onPress={() => onScrollTo?.(attachmentsY.current)}
            />
            <Badge size={16} style={[styles.badge, { backgroundColor: palette.info }]}>
              {attachments.length}
            </Badge>
          </View>
        ) : null}
      </View>

      <View style={styles.metaGrid}>
        {meta(t.billDate, readableDate(bill.transaction_date))}
        {bill.due_date ? meta(t.dueDate, readableDate(bill.due_date)) : null}
        {meta(t.supplier, bill.stakeholder?.name)}
        {sourceNo ? meta(t.sourceDocument, sourceNo) : null}
        {bill.internal_reference ? meta(t.internalReference, bill.internal_reference) : null}
        {bill.supplier_reference ? meta(t.supplierReference, bill.supplier_reference) : null}
        {meta(t.preparedBy, bill.creator?.name)}
      </View>

      {items.length ? (
        <>
          {sectionTitle(t.items)}
          <View style={box}>
            {items.map((item, index) => (
              <View key={index} style={styles.card}>
                {index > 0 ? <Divider style={styles.divider} /> : null}
                <Text style={[styles.strong, { color: palette.textPrimary }]}>
                  {item.product?.name || item.product?.item_name}
                  {item.vat_exempted ? (
                    <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                      {` ${t.vatExempt}`}
                    </Text>
                  ) : null}
                </Text>
                {withQuantity ? (
                  <>
                    {line(t.qty, item.quantity != null ? String(item.quantity) : '')}
                    {line(t.rate, item.rate != null ? money(item.rate) : '')}
                  </>
                ) : null}
                {line(t.amount, money(item.amount))}
              </View>
            ))}
          </View>
        </>
      ) : null}

      {adjustments.length ? (
        <>
          {sectionTitle(t.adjustments)}
          <View style={box}>
            {adjustments.map((adjustment, index) => (
              <View key={adjustment.id} style={styles.card}>
                {index > 0 ? <Divider style={styles.divider} /> : null}
                {line(t.ledger, adjustment.complement_ledger?.name ?? '')}
                {line(t.description, adjustment.description ?? '')}
                {line(t.type, adjustment.type === 'deduction' ? t.deduction : t.addition)}
                {line(
                  t.amount,
                  `${adjustment.type === 'deduction' ? '-' : '+'}${money(adjustment.amount)}`
                )}
              </View>
            ))}
          </View>
        </>
      ) : null}

      <View style={box}>
        {line(t.goodsServicesAmount, money(bill.amount))}
        {bill.vat_amount ? line(t.vat, money(bill.vat_amount)) : null}
        <Divider style={styles.divider} />
        {line(t.netPayable, money(bill.net_amount), true)}
      </View>

      {bill.narration ? (
        <>
          {sectionTitle(t.narration)}
          <View style={box}>
            <Text style={[styles.centerText, { color: palette.textPrimary }]}>
              {bill.narration}
            </Text>
          </View>
        </>
      ) : null}

      {payments.length ? (
        <>
          {sectionTitle(t.payments)}
          <View style={box}>
            {payments.map((payment, index) => (
              <View key={payment.id} style={styles.card}>
                {index > 0 ? <Divider style={styles.divider} /> : null}
                <View style={styles.voucherRow}>
                  {canViewPayments ? (
                    <Pressable
                      accessibilityRole="link"
                      accessibilityHint={tips.viewPayment}
                      onPress={() => setPreviewPaymentId(payment.id)}
                    >
                      <Text style={[styles.link, { color: palette.primary }]}>
                        {payment.voucherNo}
                      </Text>
                    </Pressable>
                  ) : (
                    <Text style={[styles.strong, { color: palette.textPrimary }]}>
                      {payment.voucherNo}
                    </Text>
                  )}
                  {payment.cancelled_at ? (
                    <Chip
                      compact
                      mode="outlined"
                      icon="cancel"
                      style={{ borderColor: palette.error }}
                      textStyle={{ color: palette.error }}
                      accessibilityHint={format(t.cancelledHint, {
                        date: readableDate(payment.cancelled_at),
                      })}
                    >
                      {t.cancelled}
                    </Chip>
                  ) : null}
                </View>
                {line(t.date, readableDate(payment.transaction_date))}
                {line(t.paidFrom, payment.credit_ledger?.name ?? '')}
                {line(t.reference, payment.reference || payment.narration || '')}
                {line(t.amount, money(payment.amount))}
              </View>
            ))}
          </View>
        </>
      ) : null}

      {attachments.length ? (
        <View
          onLayout={(event) => {
            attachmentsY.current = event.nativeEvent.layout.y;
          }}
        >
          {sectionTitle(t.attachments)}
          <View style={box}>
            {attachments.map((entry, index) => (
              <View key={entry.attachment?.id ?? index} style={styles.attachment}>
                <Icon source="paperclip" size={18} color={palette.textSecondary} />
                <Pressable
                  accessibilityRole="link"
                  style={styles.flex}
                  disabled={!entry.attachment?.full_path}
                  onPress={() => {
                    if (entry.attachment?.full_path) {
                      void Linking.openURL(entry.attachment.full_path);
                    }
                  }}
                >
                  <Text style={{ color: palette.primary }}>{entry.attachment?.name}</Text>
                </Pressable>
                <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                  ({entry.source})
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {/* Mounted on open so its document sits above this dialog. */}
      {previewPaymentId ? (
        <PaymentPreviewDialog
          open
          paymentId={previewPaymentId}
          onClose={() => setPreviewPaymentId(null)}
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
  attachmentsBadge: { position: 'absolute', top: -8, right: -8 },
  badge: { position: 'absolute', top: 4, right: 4 },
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
  attachment: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
