import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { AdjustmentDetails } from '../../../../../../api/modules/pos/sales/adjustments/services';
import { useAuth } from '../../../../../../auth/AuthProvider';
import { dictionary } from '../../../../../../i18n';
import { fonts } from '../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../../dashboard/format';
import { twoDecimals } from '../documentParts';
import { currencyAmount } from '../invoiceQueries';
import { Figure } from '../invoiceParts';

const x = dictionary.posExtra.invoices.adjustmentDocument;

type AdjustmentLine = AdjustmentDetails['items'][number];

// VAT of a line that is not exempted.
const lineVat = (item: AdjustmentLine) =>
  item.vat_exempted !== 1
    ? Number(item.quantity) * Number(item.rate) * ((Number(item.vat_percentage) || 0) / 100)
    : 0;

type Props = { adjustment: AdjustmentDetails };

// Port of live-repo invoice/saleAdjustment/AdjustmentOnScreen.tsx: the note as native views,
// with one card per line instead of the table. It uses only useAuth and the theme, so it also
// works inside a Portal.
export default function AdjustmentOnScreen({ adjustment }: Props) {
  const { palette, isDark } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const currencyCode = adjustment.currency?.code;
  const items = useMemo(() => adjustment.items ?? [], [adjustment.items]);
  const costCenters = adjustment.cost_centers ?? [];

  const mainColor = organization?.settings?.main_color || '#2113AD';
  const headerColor = isDark ? '#29f096' : mainColor;
  const contrastText = organization?.settings?.contrast_text || '#FFFFFF';

  const { totalAmountForVAT, totalAmount, grandTotal, hasVAT } = useMemo(() => {
    const vat = items.reduce((total, item) => total + lineVat(item), 0);
    const total = items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.rate), 0);
    return { totalAmountForVAT: vat, totalAmount: total, grandTotal: total + vat, hasVAT: vat > 0 };
  }, [items]);

  const totalsRow = (label: string, amount: number, bold = false) => (
    <View style={styles.totalRow} key={label}>
      <Text
        style={[
          styles.totalLabel,
          { color: bold ? headerColor : palette.textPrimary },
          bold && styles.bold,
        ]}
      >
        {label}
      </Text>
      <Text
        style={[
          styles.totalValue,
          { color: bold ? headerColor : palette.textPrimary },
          bold && styles.bold,
        ]}
      >
        {currencyAmount(amount, currencyCode)}
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Header Section */}
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={[styles.title, { color: headerColor }]}>
            {adjustment.note_type === 'debit' ? x.debitNote : x.creditNote}
          </Text>
          <Text style={[styles.voucherNo, { color: palette.textPrimary }]}>
            {adjustment.voucherNo}
          </Text>
        </View>
        {/* WEB-QUIRK: the on-screen note shows adjustment_date; the PDF shows transaction_date. */}
        <Text style={{ color: palette.textSecondary }}>
          {readableDate(adjustment.adjustment_date)}
        </Text>
      </View>

      {/* Metadata Section */}
      {costCenters.length > 0 ? (
        <View>
          <Text style={[styles.caption, { color: palette.textPrimary }]}>
            {costCenters.length > 1 ? x.costCenters : x.costCenter}
          </Text>
          <Text style={{ color: palette.textPrimary }}>
            {costCenters.map((costCenter) => costCenter.name).join(', ')}
          </Text>
        </View>
      ) : null}

      {/* Items */}
      <View style={[styles.items, { borderColor: palette.divider }]}>
        <View style={[styles.itemsHeader, { backgroundColor: mainColor }]}>
          <Text style={[styles.itemsHeaderText, { color: contrastText }]}>{`# ${x.product}`}</Text>
        </View>
        {items.map((item, index) => {
          const itemAmount = Number(item.quantity) * Number(item.rate);
          const unitDisplay =
            typeof item.measurement_unit === 'string'
              ? item.measurement_unit
              : item.measurement_unit?.symbol || '';
          return (
            <View
              key={`${item.product?.name || index}-${index}`}
              style={[
                styles.item,
                { backgroundColor: index % 2 === 1 ? palette.background : palette.paper },
              ]}
            >
              <Text style={{ color: palette.textPrimary }}>
                <Text style={styles.medium}>{`${index + 1}. ${item.product?.name ?? ''}`}</Text>
                {item.description ? (
                  <Text style={{ color: palette.textSecondary }}>{` (${item.description})`}</Text>
                ) : null}
              </Text>
              <View style={styles.figures}>
                <Figure label={x.unit} value={unitDisplay} />
                <Figure
                  label={x.quantity}
                  value={Number(item.quantity).toLocaleString()}
                  align="right"
                />
                <Figure label={x.rate} value={twoDecimals(Number(item.rate))} align="right" />
              </View>
              <View style={styles.figures}>
                {hasVAT ? (
                  <Figure
                    label={x.vat}
                    value={item.vat_exempted !== 1 ? twoDecimals(lineVat(item)) : x.exempt}
                    align="right"
                  />
                ) : null}
                <Figure label={x.amount} value={twoDecimals(itemAmount)} align="right" />
              </View>
            </View>
          );
        })}
        {items.length === 0 ? (
          <Text style={[styles.empty, { color: palette.textSecondary }]}>{x.noItems}</Text>
        ) : null}
      </View>

      {/* Totals Section */}
      {items.length > 0 ? (
        <View>
          {totalsRow(x.subtotal, totalAmount)}
          {hasVAT
            ? [totalsRow(x.vat, totalAmountForVAT), totalsRow(x.grandTotal, grandTotal, true)]
            : totalsRow(x.total, totalAmount, true)}
        </View>
      ) : null}

      {/* Footer Section */}
      <View style={styles.footer}>
        <View style={styles.flex}>
          <Text style={[styles.caption, { color: palette.textPrimary }]}>{x.narration}</Text>
          <Text style={{ color: palette.textPrimary }}>{adjustment.narration}</Text>
        </View>
        <View>
          <Text style={[styles.caption, { color: palette.textPrimary }]}>{x.postedBy}</Text>
          <Text style={[styles.medium, { color: palette.textPrimary }]}>
            {adjustment.creator?.name}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 16 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontFamily: fonts.semiBold, fontSize: 20 },
  voucherNo: { fontFamily: fonts.medium, fontSize: 15, marginTop: 4 },
  caption: { fontFamily: fonts.semiBold, fontSize: 13 },
  items: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  itemsHeader: { paddingHorizontal: 10, paddingVertical: 8 },
  itemsHeaderText: { fontFamily: fonts.semiBold },
  item: { padding: 10, gap: 6 },
  medium: { fontFamily: fonts.medium },
  figures: { flexDirection: 'row', gap: 8 },
  empty: { textAlign: 'center', paddingVertical: 24 },
  totalRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 16, marginBottom: 6 },
  totalLabel: { fontFamily: fonts.medium, textAlign: 'right' },
  totalValue: { fontFamily: fonts.medium, minWidth: 110, textAlign: 'right' },
  bold: { fontFamily: fonts.bold },
  footer: { flexDirection: 'row', gap: 16 },
});
