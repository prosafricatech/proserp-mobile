import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, Text } from 'react-native-paper';
import type { Proforma } from '../../../api/modules/pos/proformas/types';
import type { Organization } from '../../../auth/types';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import ProductThumbnail from '../proformaInvoices/ProductThumbnail';
import { currencyAmount } from '../proformaInvoices/proformaQueries';

const t = dictionary.posExtra.proformas.document;

const formatNumber = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

type Props = {
  proforma: Proforma;
  organization: Organization;
};

// Port of live-repo pos/onScreenPreviews/ProformaOnScreen.tsx. Its items table becomes one
// card per item; every column is kept.
export default function ProformaOnScreen({ proforma, organization }: Props) {
  const { palette, isDark } = useAppTheme();
  const currencyCode = proforma.currency?.code;
  const mainColor = organization.settings?.main_color || '#2113AD';
  const headerColor = isDark ? '#29f096' : mainColor;
  const contrastText = organization.settings?.contrast_text || '#FFFFFF';
  const vatPercentage = proforma.vat_percentage ?? 0;
  const amount = proforma.amount ?? 0;
  const grandTotal = amount + (proforma.vat_amount ?? 0);
  const items = proforma.items ?? [];

  const formatCurrency = (value: number) => currencyAmount(value, currencyCode, 2);

  const meta = (label: string, value: string) => (
    <View key={label} style={styles.meta}>
      <Text style={[styles.metaLabel, { color: headerColor }]}>{label}</Text>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
    </View>
  );

  const line = (label: string, value: string) => (
    <View key={label} style={styles.line}>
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
        <Text style={[styles.title, { color: headerColor }]}>{t.title}</Text>
        <Text style={[styles.number, { color: palette.textPrimary }]}>{proforma.proformaNo}</Text>
      </View>

      {/* Metadata */}
      <View style={styles.metaGrid}>
        {meta(t.proformaDate, readableDate(proforma.proforma_date))}
        {proforma.reference ? meta(t.reference, proforma.reference) : null}
        {proforma.expiry_date ? meta(t.validUntil, readableDate(proforma.expiry_date)) : null}
      </View>

      {/* Items (web table rows) */}
      <View style={[styles.table, { borderColor: palette.divider }]}>
        <View style={[styles.tableHead, { backgroundColor: mainColor }]}>
          <Text style={[styles.headText, { color: contrastText }]}>
            {`${t.serialNo} · ${t.productService}`}
          </Text>
        </View>
        {items.map((proformaItem, index) => {
          const vatExempted = !!proformaItem.product?.vat_exempted;
          return (
            <View
              key={proformaItem.id ?? index}
              style={[
                styles.item,
                { backgroundColor: index % 2 === 1 ? palette.background : palette.paper },
              ]}
            >
              <View style={styles.itemHead}>
                <Text style={[styles.serial, { color: palette.textPrimary }]}>{index + 1}</Text>
                <ProductThumbnail
                  uri={proformaItem.product?.main_photo?.full_path}
                  name={proformaItem.product?.name}
                  size={48}
                  tone="brand"
                />
                <View style={styles.flex}>
                  <Text style={[styles.medium, { color: palette.textPrimary }]}>
                    {proformaItem.product?.name}
                    {proformaItem.product?.description ? (
                      <Text style={[styles.italic, { color: '#888' }]}>
                        {` (${proformaItem.product.description})`}
                      </Text>
                    ) : null}
                  </Text>
                  {proformaItem.description ? (
                    <Text style={[styles.italic, styles.small, { color: '#9e9e9e' }]}>
                      {proformaItem.description}
                    </Text>
                  ) : null}
                </View>
              </View>
              <Divider style={styles.itemDivider} />
              {line(t.unit, proformaItem.measurement_unit?.symbol ?? '')}
              {line(t.quantity, proformaItem.quantity.toLocaleString('en-US'))}
              {line(vatPercentage ? t.priceExclusive : t.price, formatNumber(proformaItem.rate))}
              {vatPercentage > 0
                ? line(
                    t.vat,
                    !vatExempted ? formatNumber(vatPercentage * proformaItem.rate * 0.01) : '0.00'
                  )
                : null}
              {line(
                vatPercentage ? t.amountInclusive : t.amount,
                formatNumber(
                  proformaItem.quantity *
                    proformaItem.rate *
                    (!vatExempted ? (100 + vatPercentage) * 0.01 : 1)
                )
              )}
            </View>
          );
        })}
      </View>

      {/* Totals */}
      <View style={styles.totals}>
        {total(t.subtotal, formatCurrency(amount), false)}
        {vatPercentage > 0 ? (
          <>
            {total(
              format(t.vatRate, { rate: vatPercentage }),
              formatCurrency(proforma.vat_amount ?? 0),
              false
            )}
            {total(t.grandTotal, formatCurrency(grandTotal), true)}
          </>
        ) : (
          total(t.total, formatCurrency(amount), true)
        )}
      </View>

      {/* Remarks */}
      {proforma.remarks ? (
        <View style={styles.remarks}>
          <Text style={[styles.metaLabel, { color: headerColor }]}>{t.remarks}</Text>
          <Text style={{ color: palette.textPrimary }}>{proforma.remarks}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  flex: { flex: 1 },
  center: { alignItems: 'center', gap: 4 },
  title: { fontFamily: fonts.bold, fontSize: 22, textAlign: 'center' },
  number: { fontFamily: fonts.bold, fontSize: 17 },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  meta: { flexBasis: '50%', paddingRight: 8, gap: 2 },
  metaLabel: { fontFamily: fonts.bold, fontSize: 13 },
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
  small: { fontSize: 12 },
  mono: { fontVariant: ['tabular-nums'] },
  totals: { padding: 8, gap: 6 },
  grandTotal: { fontFamily: fonts.bold, fontSize: 17 },
  remarks: { gap: 4 },
});
