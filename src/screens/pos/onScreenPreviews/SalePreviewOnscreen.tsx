import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, ProgressBar, Text } from 'react-native-paper';
import type { SaleReceiptRow } from '../../../api/modules/pos/counter/types';
import type { SalesOrder } from '../../../api/modules/pos/sales/types';
import type { Organization } from '../../../auth/types';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import { currencyTwoDecimals, orderStatementRows, twoDecimals } from '../counter/saleHtml';

const t = dictionary.posExtra.counter.document;
const tips = dictionary.tooltips;

type Props = {
  sale: SalesOrder;
  organization: Organization;
  showStatement?: boolean;
  saleReceipts?: SaleReceiptRow[];
  isLoadingStatement?: boolean;
};

// Port of live-repo pos/onScreenPreviews/SalePreviewOnscreen.tsx. The items and order
// statement tables become one card per row; every column is kept and the column tooltips
// become accessibility labels.
export default function SalePreviewOnscreen({
  sale,
  organization,
  showStatement = false,
  saleReceipts,
  isLoadingStatement = false,
}: Props) {
  const { palette, isDark } = useAppTheme();
  const currencyCode = sale.currency?.code;
  const mainColor = organization.settings?.main_color || '#2113AD';
  const headerColor = isDark ? '#29f096' : mainColor;
  const contrastText = organization.settings?.contrast_text || '#FFFFFF';
  const vatPercentage = sale.vat_percentage;
  const stakeholder = sale.stakeholder;
  const grandTotal = sale.amount + sale.vat_amount;
  const statementRows = orderStatementRows(sale, saleReceipts);

  const formatCurrency = (amount: number) => currencyTwoDecimals(amount, currencyCode);

  const meta = (label: string, value?: string) => (
    <View key={label} style={styles.meta}>
      <Text style={[styles.metaLabel, { color: headerColor }]}>{label}</Text>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
    </View>
  );

  const contact = (label: string, value?: string | null) =>
    value ? (
      <View key={label} style={styles.contact}>
        <Text variant="bodySmall" style={[styles.medium, { color: palette.textPrimary }]}>
          {label}
        </Text>
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {value}
        </Text>
      </View>
    ) : null;

  const line = (label: string, value: string, accessibilityLabel?: string) => (
    <View
      key={label}
      style={styles.line}
      accessibilityLabel={accessibilityLabel ? `${accessibilityLabel}: ${value}` : undefined}
    >
      <Text style={[styles.flex, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[styles.mono, { color: palette.textPrimary }]}>{value}</Text>
    </View>
  );

  const total = (label: string, value: string, emphasis: boolean) => (
    <View key={label} style={styles.line}>
      <Text
        style={[
          styles.flex,
          emphasis ? styles.grandTotal : styles.medium,
          { color: emphasis ? headerColor : palette.textPrimary },
        ]}
      >
        {label}
      </Text>
      <Text
        style={[
          styles.mono,
          emphasis ? styles.grandTotal : styles.medium,
          { color: emphasis ? headerColor : palette.textPrimary },
        ]}
      >
        {value}
      </Text>
    </View>
  );

  return (
    <View style={styles.wrap}>
      {/* Header */}
      <View style={styles.center}>
        <Text style={[styles.title, { color: headerColor }]}>{t.salesOrder}</Text>
        <Text style={[styles.number, { color: palette.textPrimary }]}>{sale.saleNo}</Text>
        {sale.reference ? (
          <Text style={{ color: palette.textSecondary }}>
            {format(t.reference, { reference: sale.reference })}
          </Text>
        ) : null}
      </View>

      {/* Sale information */}
      <View style={styles.metaGrid}>
        {meta(t.saleDateTime, readableDate(sale.transaction_date, true))}
        {meta(t.outlet, sale.sales_outlet?.name)}
        {sale.sales_person ? meta(t.salesPerson, sale.sales_person) : null}
        {meta(t.servedBy, sale.creator?.name)}
      </View>

      {/* Client information */}
      <View
        style={[
          styles.client,
          { borderColor: palette.divider, backgroundColor: palette.background },
        ]}
      >
        <Text style={[styles.clientTitle, { color: headerColor }]}>{t.client}</Text>
        <Divider style={styles.clientDivider} />
        <Text style={[styles.medium, styles.centerText, { color: palette.textPrimary }]}>
          {stakeholder?.name}
        </Text>
        {stakeholder?.address ? (
          <Text
            variant="bodySmall"
            style={[styles.centerText, styles.address, { color: palette.textSecondary }]}
          >
            {stakeholder.address}
          </Text>
        ) : null}
        <View style={styles.contacts}>
          {contact(t.tin, stakeholder?.tin)}
          {contact(t.vrn, stakeholder?.vrn)}
          {contact(t.phone, stakeholder?.phone)}
          {contact(t.email, stakeholder?.email)}
        </View>
      </View>

      {/* Items (web table rows) */}
      <View style={[styles.table, { borderColor: palette.divider }]}>
        <View style={[styles.tableHead, { backgroundColor: mainColor }]}>
          <Text style={[styles.headText, { color: contrastText }]}>
            {`${t.serialNo} · ${t.productService}`}
          </Text>
        </View>
        {(sale.sale_items ?? []).map((saleItem, index) => {
          // WEB-QUIRK: the on-screen order reads the product's vat_exempted flag, while the
          // receipt reads the sale item's own flag.
          const vatExempted = !!saleItem.product?.vat_exempted;
          return (
            <View
              key={saleItem.id ?? index}
              style={[
                styles.item,
                { backgroundColor: index % 2 === 1 ? palette.background : palette.paper },
              ]}
            >
              <View style={styles.itemHead}>
                <Text style={[styles.serial, { color: palette.textPrimary }]}>{index + 1}</Text>
                <View style={styles.flex}>
                  <Text style={[styles.medium, { color: palette.textPrimary }]}>
                    {saleItem.product?.name}
                  </Text>
                  {saleItem.description ? (
                    <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                      ({saleItem.description})
                    </Text>
                  ) : null}
                </View>
              </View>
              <Divider style={styles.itemDivider} />
              {line(t.qty, `${saleItem.quantity} ${saleItem.measurement_unit?.symbol ?? ''}`)}
              {line(vatPercentage ? t.priceExcl : t.price, twoDecimals(saleItem.rate), tips.price)}
              {vatPercentage > 0
                ? line(
                    t.vat,
                    !vatExempted ? twoDecimals(vatPercentage * saleItem.rate * 0.01) : '0.00',
                    tips.vat
                  )
                : null}
              {line(
                vatPercentage ? t.amountIncl : t.amount,
                twoDecimals(
                  saleItem.quantity *
                    saleItem.rate *
                    (!vatExempted ? (100 + vatPercentage) * 0.01 : 1)
                ),
                tips.amount
              )}
            </View>
          );
        })}
      </View>

      {/* Totals */}
      <View
        style={[
          styles.totals,
          { borderColor: palette.divider, backgroundColor: palette.background },
        ]}
      >
        {total(t.subtotal, formatCurrency(sale.amount), false)}
        {vatPercentage > 0 ? (
          <>
            {total(
              format(t.vatPercentage, { percentage: vatPercentage }),
              formatCurrency(sale.vat_amount),
              false
            )}
            {total(t.grandTotal, formatCurrency(grandTotal), true)}
          </>
        ) : null}
        {!vatPercentage ? total(t.total, formatCurrency(sale.amount), true) : null}
      </View>

      {/* Order statement */}
      {showStatement ? (
        <View style={styles.statement}>
          <Text style={[styles.statementTitle, { color: headerColor }]}>
            {t.orderStatementTitle}
          </Text>
          {isLoadingStatement ? <ProgressBar indeterminate color={palette.primary} /> : null}
          {!isLoadingStatement && statementRows.length === 0 ? (
            <View style={[styles.notice, { borderColor: palette.info }]}>
              <Text style={{ color: palette.info }}>{t.noReceipts}</Text>
            </View>
          ) : null}
          {!isLoadingStatement && statementRows.length > 0 ? (
            <View style={[styles.table, { borderColor: palette.divider }]}>
              <View style={[styles.tableHead, { backgroundColor: mainColor }]}>
                <Text style={[styles.headText, { color: contrastText }]}>{t.receiptNo}</Text>
              </View>
              <View style={[styles.item, { backgroundColor: palette.paper }]}>
                <View style={styles.line}>
                  <Text style={[styles.flex, styles.italic, { color: palette.textPrimary }]}>
                    {t.orderAmount}
                  </Text>
                  <Text style={[styles.mono, { color: palette.textPrimary }]}>
                    {formatCurrency(grandTotal)}
                  </Text>
                </View>
              </View>
              {statementRows.map((row, index) => {
                const isLastRow = index === statementRows.length - 1;
                const isOutstanding = isLastRow && Math.abs(row.balance) >= 0.01;
                return (
                  <View
                    key={row.id}
                    style={[
                      styles.item,
                      { backgroundColor: index % 2 === 0 ? palette.background : palette.paper },
                    ]}
                  >
                    <Text style={[styles.medium, { color: palette.textPrimary }]}>
                      {row.voucherNo}
                    </Text>
                    <Divider style={styles.itemDivider} />
                    {line(t.date, readableDate(row.transaction_date))}
                    {line(t.receivedIn, row.debit_ledger?.name || t.notAvailable)}
                    {line(t.narration, row.narration || t.notAvailable)}
                    {line(t.amountReceived, formatCurrency(row.amount))}
                    <View style={styles.line}>
                      <Text style={[styles.flex, { color: palette.textSecondary }]}>
                        {t.balance}
                      </Text>
                      <Text
                        style={[
                          styles.mono,
                          isOutstanding
                            ? [styles.outstanding, { color: palette.error }]
                            : { color: palette.textPrimary },
                        ]}
                      >
                        {formatCurrency(row.balance)}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  flex: { flex: 1 },
  center: { alignItems: 'center', gap: 4 },
  centerText: { textAlign: 'center' },
  title: { fontFamily: fonts.bold, fontSize: 24, textAlign: 'center' },
  number: { fontFamily: fonts.bold, fontSize: 17 },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  meta: { flexBasis: '50%', paddingRight: 8, gap: 2 },
  metaLabel: { fontFamily: fonts.bold, fontSize: 13 },
  client: { borderWidth: 1, borderRadius: 8, padding: 12 },
  clientTitle: { fontFamily: fonts.bold, fontSize: 15, textAlign: 'center' },
  clientDivider: { marginTop: 6, marginBottom: 10 },
  address: { marginTop: 6 },
  contacts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: 12,
    rowGap: 4,
    marginTop: 6,
  },
  contact: { flexDirection: 'row', gap: 4 },
  table: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  tableHead: { paddingHorizontal: 12, paddingVertical: 8 },
  headText: { fontFamily: fonts.semiBold, fontSize: 14 },
  item: { padding: 12, gap: 4 },
  itemHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  serial: { minWidth: 18, fontFamily: fonts.medium },
  itemDivider: { marginVertical: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  medium: { fontFamily: fonts.medium },
  italic: { fontStyle: 'italic' },
  mono: { fontVariant: ['tabular-nums'] },
  totals: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 6 },
  grandTotal: { fontFamily: fonts.bold, fontSize: 18 },
  statement: { gap: 8 },
  statementTitle: { fontFamily: fonts.bold, fontSize: 15 },
  notice: { borderWidth: 1, borderRadius: 8, padding: 12 },
  outstanding: { fontFamily: fonts.bold, fontSize: 17 },
});
