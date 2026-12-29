import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, Text } from 'react-native-paper';
import type { Currency } from '../../../api/modules/masters/types';
import type { GrnDetails } from '../../../api/modules/procurement/grns/services';
import type { Organization } from '../../../auth/types';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import { grnTotals } from './grnHtml';

const t = dictionary.procurementExtra.grns.document;

const formatNumber = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

type Props = {
  grn: GrnDetails;
  baseCurrency?: Currency;
  organization: Organization;
  // Web: checkOrganizationPermission([PERMISSIONS.ACCOUNTS_REPORTS]).
  displayAmounts: boolean;
};

// Port of live-repo procurement/grns/GrnOnScreenPreview.jsx; its items table becomes one
// card per item.
export default function GrnOnScreenPreview({
  grn,
  baseCurrency,
  organization,
  displayAmounts,
}: Props) {
  const { palette, isDark } = useAppTheme();
  const headerColor = isDark ? '#29f096' : organization.settings?.main_color || '#2113AD';
  const currencySymbol = grn.currency?.symbol ?? '';
  const base = baseCurrency?.symbol ?? '';
  const exchangeRate = grn.exchange_rate;
  const costFactor = grn.cost_factor;
  const hasCosts = grn.additional_costs.length > 0;
  const { totalAmountBaseCurrency, totalAmount, totalAdditionalCosts } = grnTotals(grn);

  const meta = (label: string, value: React.ReactNode) => (
    <View key={label} style={styles.meta}>
      <Text style={[styles.metaLabel, { color: headerColor }]}>{label}</Text>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
    </View>
  );

  const box = [styles.box, { borderColor: palette.divider, backgroundColor: palette.background }];
  const sectionTitle = (title: string) => (
    <Text style={[styles.sectionTitle, { color: headerColor }]}>{title}</Text>
  );
  const amountRow = (label: string, value: string, bold = false) => (
    <View key={label} style={styles.amountRow}>
      <Text style={[styles.flex, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[bold && styles.bold, { color: palette.textPrimary }]}>{value}</Text>
    </View>
  );

  return (
    <View style={styles.wrap}>
      {/* Header */}
      <View style={styles.center}>
        <Text style={[styles.title, { color: headerColor }]}>{t.title}</Text>
        <Text style={[styles.number, { color: palette.textPrimary }]}>{grn.grnNo}</Text>
      </View>

      {/* Metadata */}
      <View style={styles.metaGrid}>
        {meta(t.dateReceived, readableDate(grn.date_received))}
        {grn.reference ? meta(t.reference, grn.reference) : null}
        {meta(t.currency, grn.currency?.name)}
        {grn.currency?.id > 1 && displayAmounts ? meta(t.exchangeRate, String(exchangeRate)) : null}
        {grn.cost_factor > 1 && displayAmounts ? meta(t.costFactor, String(costFactor)) : null}
        {meta(t.supplier, grn.order?.stakeholder?.name)}
        {meta(t.receivingStore, grn.store?.name)}
        {grn.cost_center ? meta(t.costCenter, grn.cost_center.name) : null}
        {meta(t.receivedBy, grn.creator?.name)}
      </View>

      {/* Items */}
      {sectionTitle(t.itemsReceived)}
      <View style={box}>
        {grn.items.map((item, index) => (
          <View key={`${item.purchase_order_item_id}-${index}`} style={styles.item}>
            {index > 0 ? <Divider style={styles.itemDivider} /> : null}
            <View style={styles.amountRow}>
              <Text style={[styles.flex, styles.bold, { color: palette.textPrimary }]}>
                {`${index + 1}. ${item.product?.name ?? ''}`}
              </Text>
              <Text style={{ color: palette.textPrimary }} accessibilityHint={t.quantity}>
                {`${item.quantity} ${item.measurement_unit?.symbol ?? ''}`}
              </Text>
            </View>
            {displayAmounts ? (
              <>
                {amountRow(
                  format(t.unitPrice, { currency: currencySymbol }),
                  formatNumber(item.rate)
                )}
                {amountRow(
                  format(t.amount, { currency: currencySymbol }),
                  formatNumber(item.quantity * item.rate)
                )}
              </>
            ) : null}
            {displayAmounts && hasCosts ? (
              <>
                {amountRow(
                  format(t.unitCost, { currency: base }),
                  formatNumber(costFactor * item.rate * exchangeRate)
                )}
                {amountRow(
                  format(t.amount, { currency: base }),
                  formatNumber(costFactor * item.rate * exchangeRate * item.quantity)
                )}
              </>
            ) : null}
          </View>
        ))}
        {displayAmounts ? (
          <>
            <Divider style={styles.itemDivider} />
            {/* WEB-QUIRK: the table's TOTAL row only fills the order-currency Amount column. */}
            {amountRow(t.total, formatNumber(totalAmount), true)}
          </>
        ) : null}
      </View>

      {/* Additional costs */}
      {displayAmounts && hasCosts ? (
        <>
          {sectionTitle(t.additionalCosts)}
          <View style={box}>
            {grn.additional_costs.map((cost, index) => (
              <View key={`${cost.id ?? cost.name}-${index}`}>
                {index > 0 ? <Divider style={styles.itemDivider} /> : null}
                <View style={styles.costRow}>
                  <Text style={[styles.flex, styles.medium, { color: palette.textPrimary }]}>
                    {cost.name}
                    {cost.vat_exempted ? (
                      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                        {` ${t.vatExempt}`}
                      </Text>
                    ) : null}
                  </Text>
                  <View style={styles.costAmount}>
                    <Text
                      style={[styles.mono, { color: palette.textPrimary }]}
                      accessibilityHint={format(t.amountIn, {
                        currency: cost.currency?.symbol ?? '',
                      })}
                    >
                      {`${cost.currency?.symbol ?? ''} ${formatNumber(cost.amount)}`}
                    </Text>
                    <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                      {format(t.exchangeRateValue, { rate: cost.exchange_rate })}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
            <Divider style={styles.itemDivider} />
            {amountRow(
              format(t.totalAdditionalCosts, { currency: base }),
              `${base} ${formatNumber(totalAdditionalCosts)}`,
              true
            )}
          </View>
        </>
      ) : null}

      {/* Totals */}
      {displayAmounts ? (
        <View style={[box, styles.amountRow]}>
          <Text style={[styles.flex, styles.total, { color: headerColor }]}>
            {format(t.totalValueOfGoods, { currency: base })}
          </Text>
          <Text style={[styles.total, styles.mono, { color: headerColor }]}>
            {formatNumber(totalAmountBaseCurrency)}
          </Text>
        </View>
      ) : null}

      {/* Remarks */}
      {grn.remarks ? (
        <>
          {sectionTitle(t.remarks)}
          <View style={box}>
            <Text style={[styles.centerText, { color: palette.textPrimary }]}>{grn.remarks}</Text>
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  flex: { flex: 1 },
  center: { alignItems: 'center', gap: 4 },
  centerText: { textAlign: 'center', lineHeight: 22 },
  title: { fontFamily: fonts.bold, fontSize: 22, textAlign: 'center' },
  number: { fontFamily: fonts.bold, fontSize: 17 },
  metaGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  meta: { flexBasis: '50%', paddingRight: 8, gap: 2 },
  metaLabel: { fontFamily: fonts.semiBold, fontSize: 13 },
  sectionTitle: { fontFamily: fonts.semiBold, fontSize: 17, textAlign: 'center', marginTop: 4 },
  box: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 6 },
  item: { gap: 4 },
  itemDivider: { marginVertical: 6 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  costRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 4 },
  costAmount: { alignItems: 'flex-end' },
  bold: { fontFamily: fonts.bold },
  medium: { fontFamily: fonts.medium },
  mono: { fontVariant: ['tabular-nums'] },
  total: { fontFamily: fonts.bold, fontSize: 16 },
});
