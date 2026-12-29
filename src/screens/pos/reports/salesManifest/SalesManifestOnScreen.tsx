import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Divider, Icon, Text } from 'react-native-paper';
import type { SalesManifestData } from '../../../../api/modules/pos/reports/types';
import type { Organization } from '../../../../auth/types';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { documentColors } from '../shared/posReportHtml';
import { fixed2 } from '../shared/amounts';
import { manifestItem, manifestSaleTotals, manifestSummary } from './salesManifestMath';

const t = dictionary.pos.reports.salesManifest;
const tips = dictionary.tooltips;

// Port of live-repo pos/reports/salesManifest/SalesManifestOnScreen.tsx in its small-screen
// layout: the summary, the collected cash distribution, then one expandable card per sale.
export default function SalesManifestOnScreen({
  reportData,
  organization,
  separateVAT,
  financePersonnel,
}: {
  reportData: SalesManifestData;
  organization: Organization;
  separateVAT: boolean;
  financePersonnel: boolean;
}) {
  const { palette, isDark } = useAppTheme();
  const { main, contrast } = documentColors(organization);
  const headerColor = isDark ? '#29f096' : main;
  const colors = {
    amount: isDark ? '#64B5F6' : 'blue',
    cogs: isDark ? '#EF9A9A' : 'red',
    profit: isDark ? '#81C784' : 'green',
  };
  // Web: every sale starts expanded.
  const [expanded, setExpanded] = useState<boolean[]>(() =>
    reportData.transactions.map(() => true)
  );
  const toggle = (index: number) =>
    setExpanded((current) => {
      const next = [...current];
      next[index] = !next[index];
      return next;
    });

  const summary = manifestSummary(reportData);

  const summaryRow = (label: string, value: number, color?: string) => (
    <View style={[styles.summaryRow, { borderColor: palette.divider }]}>
      <Text style={{ color: palette.textPrimary }}>{label}</Text>
      <Text style={{ color: color ?? palette.textPrimary }}>{fixed2(value)}</Text>
    </View>
  );

  const info = (label: string, value: string | number, color?: string) => (
    <View style={styles.info}>
      <Text style={[styles.infoLabel, { color: color ?? palette.textPrimary }]}>{`${label}:`}</Text>
      <Text style={[styles.infoValue, { color: color ?? palette.textPrimary }]}>{value}</Text>
    </View>
  );

  return (
    <View style={styles.wrap}>
      {/* Summary */}
      <View style={[styles.box, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
        <Text style={[styles.bar, { backgroundColor: main, color: contrast }]}>{t.summary}</Text>
        <Text style={[styles.note, { color: palette.textSecondary }]}>
          {t.convertedNoteOnScreen}
        </Text>
        {summaryRow(t.totalSales, summary.totalSalesVatInclusive, colors.amount)}
        {separateVAT && summary.totalSalesVatInclusive - summary.totalSales > 0 ? (
          <>
            {summaryRow(t.salesVatExcl, summary.totalSales)}
            {summaryRow(t.vat, summary.totalSalesVatInclusive - summary.totalSales)}
          </>
        ) : null}
        {financePersonnel ? (
          <>
            {summaryRow(t.totalCogs, summary.totalCoGS, colors.cogs)}
            {summaryRow(t.totalProfit, summary.totalProfit, colors.profit)}
          </>
        ) : null}
      </View>

      {/* Collected cash distribution */}
      {reportData.collection_distribution ? (
        <View
          style={[styles.box, { backgroundColor: palette.paper, borderColor: palette.divider }]}
        >
          <Text style={[styles.bar, { backgroundColor: main, color: contrast }]}>
            {t.collectedCashDistribution}
          </Text>
          {reportData.collection_distribution.map((cd, index) => (
            <View
              key={index}
              style={[
                styles.summaryRow,
                {
                  borderColor: palette.divider,
                  backgroundColor: index % 2 === 0 ? palette.paper : `${palette.textPrimary}0A`,
                },
              ]}
            >
              <Text style={[styles.flex, { color: palette.textPrimary }]}>{cd.name}</Text>
              <Text style={{ color: palette.textPrimary }}>{fixed2(cd.amount)}</Text>
            </View>
          ))}
          <View style={[styles.summaryRow, { backgroundColor: main }]}>
            <Text style={{ color: contrast }}>{t.total}</Text>
            <Text style={{ color: contrast }}>{fixed2(summary.totalCollectedAmount)}</Text>
          </View>
        </View>
      ) : null}

      {/* Sales details */}
      <Text style={[styles.detailsTitle, { color: headerColor }]}>{t.salesDetails}</Text>
      {reportData.transactions.map((sale, index) => {
        const open = !!expanded[index];
        const totals = manifestSaleTotals(sale, separateVAT);
        const showVat = separateVAT && !!sale.vat_percentage;
        return (
          <View
            key={index}
            style={[
              styles.card,
              {
                borderColor: palette.divider,
                backgroundColor: palette.paper,
              },
            ]}
          >
            {/* WEB-QUIRK: a sale sold below cost is tinted red for every user, even those who
                cannot see CoGS and profit. */}
            <View
              style={
                totals.profit < 0
                  ? [styles.fill, { backgroundColor: 'rgba(255, 99, 71, 0.2)' }]
                  : null
              }
            >
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                accessibilityLabel={`${sale.transaction_no} ${sale.stakeholder.name}`}
                onPress={() => toggle(index)}
                style={styles.cardHeader}
              >
                <View
                  style={[
                    styles.expandIcon,
                    { borderColor: open ? palette.primary : palette.divider },
                  ]}
                >
                  <Icon
                    source={open ? 'minus' : 'plus'}
                    size={18}
                    color={open ? palette.primary : palette.textSecondary}
                  />
                </View>
                <View style={styles.headerGrid}>
                  <Text
                    accessibilityHint={tips.transactionDate}
                    style={[styles.half, { color: palette.textPrimary }]}
                  >
                    {readableDate(sale.transaction_date)}
                  </Text>
                  <Text
                    accessibilityHint={tips.transactionNumber}
                    style={[styles.half, { color: palette.textPrimary }]}
                  >
                    {sale.transaction_no}
                  </Text>
                  <Text
                    accessibilityHint={tips.client}
                    style={[styles.half, { color: palette.textPrimary }]}
                  >
                    {sale.stakeholder.name}
                  </Text>
                  <Text
                    accessibilityHint={tips.reference}
                    style={[styles.half, { color: palette.textPrimary }]}
                  >
                    {sale.reference ?? ''}
                  </Text>
                  <Text
                    accessibilityHint={format(t.totalSalesWithCurrency, {
                      currency: sale.currency.code,
                    })}
                    style={[styles.half, { color: open ? colors.amount : palette.textPrimary }]}
                  >
                    {`${sale.currency.symbol} ${fixed2(totals.vatInclusive)}`}
                  </Text>
                </View>
              </Pressable>

              {open ? (
                <View style={styles.cardBody}>
                  <Divider />
                  <View style={styles.captions}>
                    <Text style={[styles.captionBold, { color: palette.textPrimary }]}>
                      {t.counterLabel}
                    </Text>
                    <Text style={[styles.caption, { color: palette.textPrimary }]}>
                      {sale.counter}
                    </Text>
                    <Text style={[styles.captionBold, { color: palette.textPrimary }]}>
                      {t.currencyLabel}
                    </Text>
                    <Text style={[styles.caption, { color: palette.textPrimary }]}>
                      {`${sale.currency.code} (${sale.currency.symbol})`}
                    </Text>
                  </View>

                  {sale.items.map((item, itemIndex) => {
                    const line = manifestItem(item, sale, separateVAT);
                    return (
                      <View key={itemIndex} style={[styles.item, { borderColor: palette.divider }]}>
                        <View style={styles.itemTitle}>
                          <Text accessibilityHint={tips.sN} style={{ color: palette.textPrimary }}>
                            {`${itemIndex + 1}.`}
                          </Text>
                          <Text
                            accessibilityHint={tips.product}
                            style={[styles.flex, { color: palette.textPrimary }]}
                          >
                            {item.product.name}
                          </Text>
                        </View>
                        <View style={styles.infoGrid}>
                          {info(t.qty, `${item.quantity} ${item.measurement_unit.symbol}`)}
                          {info(t.price, fixed2(line.price))}
                          {info(t.amt, fixed2(line.amount))}
                          {showVat ? info(t.vat, line.vatExempted ? 0 : fixed2(line.vat)) : null}
                          {financePersonnel ? (
                            <>
                              {info(t.cost, fixed2(line.unitCost))}
                              {info(t.cogs, fixed2(line.cost), colors.cogs)}
                              {info(t.profit, fixed2(line.profit), colors.profit)}
                            </>
                          ) : null}
                        </View>
                      </View>
                    );
                  })}

                  <View style={[styles.totals, { borderColor: palette.divider }]}>
                    <Text style={[styles.totalsTitle, { color: palette.textPrimary }]}>
                      {t.totals}
                    </Text>
                    <View style={styles.infoGrid}>
                      {info(t.amount, fixed2(totals.amount))}
                      {showVat ? info(t.vat, fixed2(totals.vat)) : null}
                      {financePersonnel ? (
                        <>
                          {info(t.cogs, fixed2(totals.cogs), colors.cogs)}
                          {info(t.profit, fixed2(totals.profit), colors.profit)}
                        </>
                      ) : null}
                    </View>
                  </View>
                </View>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12, marginTop: 8 },
  flex: { flex: 1 },
  fill: { flex: 1 },
  box: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  bar: { fontFamily: fonts.semiBold, fontSize: 16, textAlign: 'center', paddingVertical: 8 },
  note: { fontSize: 12, padding: 8 },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  detailsTitle: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center', marginTop: 16 },
  card: { borderWidth: 1, borderTopWidth: 2, borderRadius: 8, overflow: 'hidden' },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 12 },
  expandIcon: { borderWidth: 1, borderRadius: 4, marginTop: 2 },
  headerGrid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', rowGap: 4 },
  half: { width: '50%', paddingRight: 8 },
  cardBody: { paddingHorizontal: 12, paddingBottom: 16, gap: 8 },
  captions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 8 },
  captionBold: { fontFamily: fonts.bold, fontSize: 12 },
  caption: { fontSize: 12 },
  item: { borderTopWidth: 1, paddingTop: 4, paddingBottom: 4, gap: 4 },
  itemTitle: { flexDirection: 'row', gap: 6 },
  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 2 },
  info: { width: '50%', flexDirection: 'row', gap: 4, paddingRight: 8 },
  infoLabel: { flex: 2, fontFamily: fonts.bold, fontSize: 12 },
  infoValue: { flex: 3 },
  totals: { borderTopWidth: 1, paddingTop: 16, gap: 8 },
  totalsTitle: { fontFamily: fonts.bold, textAlign: 'center' },
});
