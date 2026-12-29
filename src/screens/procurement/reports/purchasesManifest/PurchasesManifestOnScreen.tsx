import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, Text } from 'react-native-paper';
import type { PurchasesManifestData } from '../../../../api/modules/procurement/reports/services';
import type { Organization } from '../../../../auth/types';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { reportCostCentersToShow } from '../shared/reportHtml';
import { isFullyFulfilled, manifestAmounts } from './manifestAmounts';

const dict = dictionary.procurement.reports.procurementReports.purchasesManifest;
const statusLabel = (status?: string | null) =>
  (dict.statusOptions as Record<string, string>)[status ?? ''] ?? status ?? '';

const formatCurrency = (amount: number, currencyCode?: string) => {
  try {
    return amount?.toLocaleString('en-US', {
      style: 'currency',
      currency: currencyCode,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  } catch {
    // Web throws (and the page breaks) on a line without a currency code; show the number.
    return `${currencyCode ?? ''} ${formatNumber(amount ?? 0)}`.trim();
  }
};

const formatNumber = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Port of live-repo procurement/reports/purchasesManifest/PurchasesManifestOnScreen.tsx. The web
// table becomes one card per order line.
export default function PurchasesManifestOnScreen({
  reportData,
  organization,
  accessibleCostCenters,
}: {
  reportData: PurchasesManifestData;
  organization?: Organization;
  accessibleCostCenters: unknown[];
}) {
  const { palette, isDark } = useAppTheme();
  const headerColor = isDark ? '#29f096' : organization?.settings?.main_color || '#2113AD';
  const costCentersToShow = reportCostCentersToShow(
    reportData?.filters?.cost_centers,
    accessibleCostCenters
  );
  const items = reportData?.items ?? [];

  // Totals per currency code (web currencyTotals / totalreceivedAmt / totalPendingAmt).
  const totals = useMemo(() => {
    const ordered: Record<string, number> = {};
    const received: Record<string, number> = {};
    const pending: Record<string, number> = {};
    (reportData?.items ?? []).forEach((item) => {
      const code = item.currency?.code || 'TZS';
      const { receivedAmt, pendingAmt } = manifestAmounts(item);
      ordered[code] = (ordered[code] || 0) + (item.quantity_ordered || 0) * (item.rate || 0);
      received[code] = (received[code] || 0) + receivedAmt;
      pending[code] = (pending[code] || 0) + pendingAmt;
    });
    return [
      { label: dict.totalOrderedAmount, values: ordered },
      { label: dict.totalReceivedAmount, values: received },
      { label: dict.totalPendingAmount, values: pending },
    ];
  }, [reportData]);

  const meta = (label: string, value: string) => (
    <View style={styles.meta}>
      <Text style={[styles.metaLabel, { color: headerColor }]}>{label}</Text>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
    </View>
  );

  const pair = (label: string, value: string, color?: string) => (
    <View style={styles.pair}>
      <Text style={[styles.pairLabel, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[styles.pairValue, { color: color ?? palette.textPrimary }]}>{value}</Text>
    </View>
  );

  return (
    <View style={styles.wrap}>
      <Text style={[styles.title, { color: headerColor }]}>{dict.onScreenTitle}</Text>

      {meta(
        dict.reportingPeriod,
        `${readableDate(reportData?.filters.from)} — ${readableDate(reportData?.filters.to)}`
      )}
      {meta(dict.filterStatus, statusLabel(reportData?.filters.status))}
      {costCentersToShow.length > 0
        ? meta(dict.costCenters, costCentersToShow.map((cc) => cc.name).join(', '))
        : null}
      {reportData?.filters.suppliers && reportData.filters.suppliers.length > 0
        ? meta(dict.stakeholders, reportData.filters.suppliers.map((s) => s.name).join(', '))
        : null}

      {items.map((item, index) => {
        const { billed, qtyPending, itemAmount, receivedAmt, pendingAmt } = manifestAmounts(item);
        const unit = item.measurement_unit?.symbol || '';
        const code = item.currency?.code;
        return (
          <View
            key={index}
            style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}
          >
            <View style={styles.cardHead}>
              <Text style={[styles.orderNo, { color: palette.textPrimary }]}>
                {`${index + 1}. ${item.orderNo}`}
              </Text>
              <Text
                style={[
                  styles.status,
                  { color: isFullyFulfilled(item.status) ? palette.success : palette.warning },
                ]}
              >
                {statusLabel(item.status)}
              </Text>
            </View>
            <Text style={{ color: palette.textPrimary }}>{item.product?.name}</Text>
            {item.product?.type ? (
              <Text style={[styles.caption, { color: palette.textSecondary }]}>
                {`${dict.type}: ${
                  (dict.productTypes as Record<string, string>)[item.product.type] ??
                  item.product.type
                }`}
              </Text>
            ) : null}
            <Text style={[styles.caption, { color: palette.textSecondary }]}>
              {`${dict.ordered}: ${readableDate(item.order_date)}`}
            </Text>
            {item.date_required ? (
              <Text style={[styles.caption, { color: palette.textSecondary }]}>
                {`${dict.required}: ${readableDate(item.date_required)}`}
              </Text>
            ) : null}
            <Divider style={styles.divider} />
            {pair(dict.supplierVendor, item.vendor?.name ?? '')}
            {pair(dict.qtyOrdered, `${item.quantity_ordered?.toLocaleString()} ${unit}`)}
            {pair(
              dict.qtyReceived,
              billed ? '—' : `${item.quantity_received?.toLocaleString()} ${unit}`
            )}
            {pair(dict.qtyPending, billed ? '—' : `${qtyPending?.toLocaleString()} ${unit}`)}
            {pair(dict.rate, formatNumber(item.rate))}
            {pair(dict.orderedAmount, formatCurrency(itemAmount, code))}
            {pair(dict.receivedAmount, formatCurrency(receivedAmt, code))}
            {pair(dict.pendingAmount, formatCurrency(pendingAmt, code))}
          </View>
        );
      })}

      {items.some((item) => item.fulfilment === 'billed') ? (
        <Text style={[styles.caption, { color: palette.textSecondary }]}>{dict.billedNote}</Text>
      ) : null}

      <View
        style={[
          styles.totals,
          { backgroundColor: palette.background, borderColor: palette.divider },
        ]}
      >
        {totals.map((total, index) => (
          <View key={total.label}>
            {index > 0 ? <Divider style={styles.divider} /> : null}
            <View style={styles.totalRow}>
              <Text style={[styles.totalLabel, { color: headerColor }]}>{total.label}</Text>
              <View>
                {Object.entries(total.values).map(([currencyCode, amount]) => (
                  <Text key={currencyCode} style={[styles.totalAmount, { color: headerColor }]}>
                    {formatCurrency(amount, currencyCode)}
                  </Text>
                ))}
              </View>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  title: { fontFamily: fonts.medium, fontSize: 20, textAlign: 'center', marginBottom: 8 },
  meta: { marginBottom: 4 },
  metaLabel: { fontFamily: fonts.semiBold, fontSize: 13 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 8, padding: 12, gap: 2 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  orderNo: { fontFamily: fonts.semiBold, flexShrink: 1 },
  status: { fontFamily: fonts.semiBold },
  caption: { fontSize: 12 },
  divider: { marginVertical: 6 },
  pair: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  pairLabel: { fontSize: 13 },
  pairValue: { fontSize: 13, textAlign: 'right', flexShrink: 1 },
  totals: { marginTop: 12, padding: 12, borderWidth: 1, borderRadius: 4 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  totalLabel: { fontFamily: fonts.semiBold, fontSize: 15, flex: 1 },
  totalAmount: { fontFamily: fonts.semiBold, fontSize: 15, textAlign: 'right' },
});
