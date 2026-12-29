import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Divider, Text } from 'react-native-paper';
import type { SalesOrder } from '../../../api/modules/pos/sales/types';
import type { Organization } from '../../../auth/types';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import { currencyTwoDecimals, twoDecimals } from '../counter/saleHtml';
import VfdQrCode from '../counter/saleReceipt/VfdQrCode';
import {
  receiptTotals,
  receiptVatFactor,
  vfdReceiptOf,
} from '../counter/saleReceipt/saleReceiptHtml';

const t = dictionary.posExtra.counter.receipt;
const doc = dictionary.posExtra.counter.document;

type Props = {
  onClose: () => void;
  organization: Organization;
  sale: SalesOrder;
};

// Port of live-repo pos/onScreenPreviews/ReceiptPreviewOnScreen.tsx: the sale receipt on
// screen (the "Onscreen" tab of the receipt dialog), with TRA's verification code and QR code
// once the sale is posted to the VFD.
export default function ReceiptPreviewOnScreen({ onClose, organization, sale }: Props) {
  const { palette } = useAppTheme();
  const vfd = vfdReceiptOf(sale);
  const stakeholder = sale.stakeholder;
  const items = sale.sale_items ?? [];
  const { vatAmount, totalWithVat } = receiptTotals(sale);

  const formatCurrency = (amount: number) => currencyTwoDecimals(amount, sale.currency?.code);

  // WEB-QUIRK: this preview reads organization.vrn, while the receipt PDF reads
  // organization.settings.vrn.
  const organizationVrn: string | undefined = organization.vrn;
  const organizationPairs = [
    { label: doc.tin, value: organization.tin },
    { label: doc.vrn, value: organizationVrn },
    { label: doc.phone, value: organization.phone },
    { label: doc.serialNumber, value: organization.tra_serial_number as string | undefined },
  ].filter((pair) => !!pair.value);

  const pair = (label: string, value?: string | null, strong = false) => (
    <View key={label} style={styles.pair}>
      <Text variant="bodyMedium" style={[styles.bold, styles.flex, { color: palette.textPrimary }]}>
        {label}
      </Text>
      <Text
        variant="bodyMedium"
        style={[styles.flex, styles.right, strong && styles.medium, { color: palette.textPrimary }]}
      >
        {value}
      </Text>
    </View>
  );

  const total = (label: string, value: string, emphasis: boolean) => (
    <View key={label} style={styles.pair}>
      <Text
        variant={emphasis ? 'bodyLarge' : 'bodyMedium'}
        style={[
          styles.flex,
          emphasis && styles.bold,
          { color: emphasis ? palette.primary : palette.textPrimary },
        ]}
      >
        {label}
      </Text>
      <Text
        variant={emphasis ? 'bodyLarge' : 'bodyMedium'}
        style={[
          styles.flex,
          styles.right,
          styles.mono,
          emphasis ? styles.bold : styles.medium,
          { color: emphasis ? palette.primary : palette.textPrimary },
        ]}
      >
        {value}
      </Text>
    </View>
  );

  return (
    <View style={styles.wrap}>
      {/* Organization information */}
      <View style={styles.center}>
        <Text style={[styles.organization, { color: palette.primary }]}>{organization.name}</Text>
        {organization.address ? (
          <Text variant="bodyMedium" style={[styles.centerText, { color: palette.textSecondary }]}>
            {organization.address}
          </Text>
        ) : null}
        {organizationPairs.length > 0 ? (
          <View style={styles.contacts}>
            {organizationPairs.map((item) => (
              <View key={item.label} style={styles.contact}>
                <Text variant="bodyMedium" style={[styles.medium, { color: palette.textPrimary }]}>
                  {item.label}
                </Text>
                <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
                  {item.value}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        {organization.email ? (
          <Text variant="bodyMedium" style={[styles.centerText, { color: palette.textSecondary }]}>
            {organization.email}
          </Text>
        ) : null}
        <Text
          variant="bodyMedium"
          style={[styles.bold, styles.outlet, styles.centerText, { color: palette.primary }]}
        >
          {sale.sales_outlet?.name}
        </Text>
      </View>

      <Divider style={styles.divider} />

      {/* Receipt information */}
      {pair(t.receiptNo, sale.saleNo, true)}
      {pair(t.date, readableDate(vfd ? vfd.created_at : sale.transaction_date))}
      {vfd ? pair(t.time, vfd.receipt_time) : null}
      {sale.reference ? pair(t.reference, sale.reference) : null}

      <Divider style={styles.divider} />

      {/* Customer information */}
      {pair(t.customerName, vfd?.customer_name ? vfd.customer_name : stakeholder?.name, true)}
      {vfd?.customer_tin || stakeholder?.tin
        ? pair(t.customerTin, vfd?.customer_tin ? vfd.customer_tin : stakeholder?.tin)
        : null}
      {vfd?.customer_vrn || stakeholder?.vrn
        ? pair(t.customerVrn, vfd?.customer_vrn ? vfd.customer_vrn : stakeholder?.vrn)
        : null}
      {stakeholder?.email ? pair(t.email, stakeholder.email) : null}
      {stakeholder?.phone ? pair(t.phone, stakeholder.phone) : null}

      <Divider style={styles.divider} />

      {/* Sale items */}
      {items.map((item, index) => {
        const vatFactor = receiptVatFactor(sale, item);
        return (
          <React.Fragment key={index}>
            <View style={styles.item}>
              <Text variant="bodyMedium" style={[styles.medium, { color: palette.textPrimary }]}>
                {item.product?.name}
              </Text>
              <View style={styles.pair}>
                <Text variant="bodyMedium" style={[styles.flex, { color: palette.textSecondary }]}>
                  {`${item.quantity} ${item.measurement_unit?.symbol ?? ''} × ${twoDecimals(
                    item.rate * vatFactor
                  )}`}
                </Text>
                <Text
                  variant="bodyMedium"
                  style={[
                    styles.flex,
                    styles.right,
                    styles.medium,
                    styles.mono,
                    { color: palette.textPrimary },
                  ]}
                >
                  {twoDecimals(item.quantity * item.rate * vatFactor)}
                </Text>
              </View>
            </View>
            {index < items.length - 1 ? <Divider style={styles.itemDivider} /> : null}
          </React.Fragment>
        );
      })}

      <Divider style={styles.divider} />

      {/* Totals */}
      {total(t.subtotal, formatCurrency(sale.amount), false)}
      {sale.vat_percentage > 0 ? (
        <>
          {total(
            format(t.vatPercentage, { percentage: sale.vat_percentage }),
            formatCurrency(vatAmount),
            false
          )}
          {total(t.total, formatCurrency(totalWithVat), true)}
        </>
      ) : null}
      {sale.vat_percentage === 0 ? total(t.total, formatCurrency(sale.amount), true) : null}

      {vfd ? (
        <>
          <View style={[styles.verification, { backgroundColor: palette.background }]}>
            <Text variant="titleSmall" style={[styles.bold, { color: palette.primary }]}>
              {t.verificationCode}
            </Text>
            <Text style={[styles.code, { color: palette.textPrimary }]}>
              {vfd.verification_code}
            </Text>
          </View>
          {vfd.verification_url ? (
            <View style={styles.qr}>
              <VfdQrCode value={vfd.verification_url} />
            </View>
          ) : null}
        </>
      ) : null}

      <View style={styles.footer}>
        <Text variant="bodyMedium" style={[styles.centerText, { color: palette.textSecondary }]}>
          {`${t.servedBy} `}
          <Text style={[styles.medium, { color: palette.textPrimary }]}>{sale.creator?.name}</Text>
        </Text>
        <Text style={[styles.poweredBy, { color: palette.textSecondary }]}>{t.poweredBy}</Text>
      </View>

      <View style={styles.actions}>
        <Button mode="outlined" compact onPress={onClose}>
          {t.close}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  flex: { flex: 1 },
  center: { alignItems: 'center', gap: 4 },
  centerText: { textAlign: 'center' },
  right: { textAlign: 'right' },
  bold: { fontFamily: fonts.bold },
  medium: { fontFamily: fonts.medium },
  mono: { fontVariant: ['tabular-nums'] },
  organization: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center' },
  contacts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: 10,
    rowGap: 2,
  },
  contact: { flexDirection: 'row', gap: 4 },
  outlet: { marginTop: 6 },
  divider: { marginVertical: 10 },
  itemDivider: { marginVertical: 6 },
  pair: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  item: { gap: 2 },
  verification: { alignItems: 'center', marginTop: 20, padding: 16, borderRadius: 8, gap: 6 },
  code: { fontFamily: fonts.bold, fontSize: 19, textAlign: 'center' },
  qr: { alignItems: 'center', marginTop: 12 },
  footer: { alignItems: 'center', marginTop: 20, gap: 6 },
  poweredBy: { fontSize: 10, textAlign: 'center' },
  actions: { alignItems: 'flex-end', marginTop: 20 },
});
