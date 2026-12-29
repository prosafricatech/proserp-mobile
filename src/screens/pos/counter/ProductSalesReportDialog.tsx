import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import { posReportsApi } from '../../../api/modules/pos/reports/services';
import type {
  ProductSalesReportData,
  ProductSalesReportGroupBy,
  ProductSalesReportRow,
  ProductSalesReportTotals,
} from '../../../api/modules/pos/reports/types';
import { useAuth } from '../../../auth/AuthProvider';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { dictionary, format } from '../../../i18n';
import { shareExcel } from '../../../lib/files/share';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { negligibleFixed2 } from '../reports/shared/amounts';
import MultiSelect from '../../../components/form/MultiSelect';
import { LANDSCAPE_PRINT_SIZE } from '../reports/shared/posReportHtml';
import ReportActions from '../../../components/common/ReportActions';
import ReportModal from '../reports/shared/ReportModal';
import { useProductOptions, useStakeholderOptions } from '../reports/shared/reportOptions';
import { useUserOutlets } from '../shared/useUserOutlets';
import {
  formatQuantity,
  productSalesReportHtml,
  rowKey,
  rowLabel,
  rowPrice,
  totalQuantity,
} from './productSalesReportHtml';

const labels = dictionary.pos.forms.counter.productSalesReport.labels;
const messages = dictionary.pos.forms.counter.productSalesReport.messages;
const groupByLabels = dictionary.posExtra.reports.productSalesReport.groupByOptions;

const EMPTY_TOTALS: ProductSalesReportTotals = {
  quantity_ordered: 0,
  quantity_dispatched: 0,
  amount_ordered: 0,
  amount_dispatched: 0,
  payment_received: 0,
};

// Dimensions a product's rows can be split by; the key is what the API expects.
const GROUP_BY_KEYS: ProductSalesReportGroupBy[] = [
  'price',
  'counter',
  'client',
  'sales_person',
  'category',
  'brand',
];
const GROUP_BY_OPTIONS = GROUP_BY_KEYS.map((key) => ({ value: key, label: groupByLabels[key] }));

// Port of live-repo pos/counter/ProductSalesReportDialog.tsx: quantities and amounts ordered,
// dispatched and paid per product, optionally split by price, counter, client and more.
export function ProductSalesReportDialog({ onClose }: { onClose: () => void }) {
  const { palette } = useAppTheme();
  const { authUser, authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  // Web reads the base currency from CurrencySelectProvider.
  const baseCurrencyCode: string = authOrganization?.base_currency?.code || '';
  const outlets = useUserOutlets();
  const stakeholders = useStakeholderOptions();
  const products = useProductOptions();

  // ===== Filters =====
  const [from, setFrom] = useState(() => dayjs().startOf('day').toISOString());
  const [to, setTo] = useState(() => dayjs().endOf('day').toISOString());
  const [counterIds, setCounterIds] = useState<(number | string)[]>([]);
  const [stakeholderIds, setStakeholderIds] = useState<number[]>([]);
  const [productIds, setProductIds] = useState<number[]>([]);
  const [groupBy, setGroupBy] = useState<ProductSalesReportGroupBy[]>([]);

  // Every counter of the user's outlets, labelled "Outlet / Counter".
  const counterOptions = useMemo(
    () =>
      (outlets.data ?? []).flatMap((outlet) =>
        (outlet.counters || []).map((counter) => ({
          value: counter.id as number | string,
          label: `${outlet.name} / ${counter.name}`,
          chipLabel: counter.name,
        }))
      ),
    [outlets.data]
  );

  // ===== Report (web useMutation: the last report stays when a new request fails) =====
  const [rows, setRows] = useState<ProductSalesReportRow[] | null>(null);
  const [totals, setTotals] = useState<ProductSalesReportTotals | null>(null);
  const [collectionDistribution, setCollectionDistribution] = useState<
    ProductSalesReportData['collection_distribution'] | null
  >(null);
  const [showPdf, setShowPdf] = useState(false);
  const [notice, setNotice] = useState('');

  const generateReport = useMutation({
    mutationFn: posReportsApi.productSalesReport,
    onSuccess: (data) => {
      setRows(data?.data || []);
      setTotals(data?.totals || EMPTY_TOTALS);
      setCollectionDistribution(data?.collection_distribution || []);
    },
    onError: (error: any) => {
      // Web only shows a message the backend sent.
      const message = error?.response?.data?.message;
      if (message) setNotice(message);
    },
  });

  const handleGenerate = () => {
    if (!from || !to) return;
    generateReport.mutate({
      group_by: groupBy.length ? groupBy : undefined,
      from,
      to,
      counter_ids: counterIds.length ? counterIds : undefined,
      stakeholder_ids: stakeholderIds.length ? stakeholderIds : undefined,
      product_ids: productIds.length ? productIds : undefined,
    });
  };

  const displayTotals = totals || EMPTY_TOTALS;

  // ===== Excel (built on the device) and PDF =====
  // WEB-QUIRK: the exports print the From/To dates now in the filter fields.
  const [exporting, setExporting] = useState(false);
  const exportExcel = async () => {
    if (!rows || !totals) return;
    setExporting(true);
    try {
      // exceljs is large: load the exporter only when it is needed.
      const { exportProductSalesReportExcel } =
        await import('../../../lib/excel/exporters/posProductSalesReport');
      const buffer = await exportProductSalesReportExcel({
        organization,
        rows,
        totals,
        collectionDistribution: collectionDistribution || [],
        from,
        to,
        baseCurrencyCode,
        printedBy: authUser?.user?.name,
      });
      await shareExcel(buffer, 'product-sales-report.xlsx');
    } catch {
      setNotice(messages.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  const html = useMemo(
    () =>
      showPdf && rows && rows.length > 0 && organization
        ? productSalesReportHtml({
            organization,
            rows,
            totals: displayTotals,
            collectionDistribution: collectionDistribution || [],
            from,
            to,
            baseCurrencyCode,
          })
        : null,
    [showPdf, rows, organization, displayTotals, collectionDistribution, from, to, baseCurrencyCode]
  );

  const figure = (label: string, value: string, bold = false) => (
    <View style={styles.figure}>
      <Text style={[styles.caption, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[{ color: palette.textPrimary }, bold ? styles.bold : null]}>{value}</Text>
    </View>
  );

  return (
    <ReportModal closeLabel={labels.close} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: palette.textPrimary }]}>{labels.title}</Text>
        {baseCurrencyCode ? (
          <Text style={[styles.centerCaption, { color: palette.textSecondary }]}>
            {format(labels.amountsInBaseCurrency, { code: baseCurrencyCode })}
          </Text>
        ) : null}

        <DateTimeInput
          label={labels.from}
          value={from}
          onChange={(value) => setFrom(value ?? '')}
        />
        <DateTimeInput label={labels.to} value={to} onChange={(value) => setTo(value ?? '')} />
        <MultiSelect
          label={labels.countersAll}
          options={counterOptions}
          value={counterIds}
          loading={outlets.isLoading}
          onChange={setCounterIds}
        />
        <MultiSelect
          label={labels.clientsAll}
          options={stakeholders.options}
          value={stakeholderIds}
          loading={stakeholders.isLoading}
          onChange={setStakeholderIds}
        />
        <MultiSelect
          label={labels.productsAll}
          options={products.options}
          value={productIds}
          loading={products.isLoading}
          onChange={setProductIds}
        />
        {/* WEB-QUIRK: the picked dimensions are listed in this list's order, and a new pick is
            added after them, so the order sent to the backend depends on the picking order. */}
        <MultiSelect
          label={labels.groupBy}
          options={GROUP_BY_OPTIONS}
          value={GROUP_BY_KEYS.filter((key) => groupBy.includes(key))}
          onChange={setGroupBy}
        />

        <ReportActions
          actionLabel={labels.generate}
          loading={generateReport.isPending}
          onAction={handleGenerate}
          onExcel={rows && rows.length > 0 ? () => void exportExcel() : undefined}
          exportingExcel={exporting}
          onPdf={rows && rows.length > 0 ? () => setShowPdf(true) : undefined}
        />

        {generateReport.isPending ? <ProgressBar indeterminate style={styles.progress} /> : null}

        {rows ? (
          rows.length === 0 ? (
            <Text style={[styles.empty, { color: palette.textSecondary }]}>{messages.noSales}</Text>
          ) : (
            <View style={styles.cards}>
              {rows.map((row) => {
                const price = rowPrice(row);
                return (
                  <View
                    key={rowKey(row)}
                    style={[
                      styles.card,
                      { borderColor: palette.divider, backgroundColor: palette.paper },
                    ]}
                  >
                    <Text style={[styles.rowLabel, { color: palette.textPrimary }]}>
                      {`${rowLabel(row)}${price !== null ? ` @ ${negligibleFixed2(price)}` : ''}`}
                    </Text>
                    <View style={styles.figures}>
                      {figure(
                        labels.qtyOrdered,
                        formatQuantity(row.quantity_ordered, row.unit_symbol)
                      )}
                      {figure(
                        labels.qtyDispatched,
                        formatQuantity(row.quantity_dispatched, row.unit_symbol)
                      )}
                      {figure(
                        labels.qtyUndispatched,
                        formatQuantity(
                          row.quantity_ordered - row.quantity_dispatched,
                          row.unit_symbol
                        )
                      )}
                      {figure(labels.amountOrdered, negligibleFixed2(row.amount_ordered))}
                      {figure(labels.amountDispatched, negligibleFixed2(row.amount_dispatched))}
                      {figure(
                        labels.amountUndispatched,
                        negligibleFixed2(row.amount_ordered - row.amount_dispatched)
                      )}
                      {figure(labels.paymentReceived, negligibleFixed2(row.payment_received))}
                    </View>
                  </View>
                );
              })}

              <View
                style={[
                  styles.card,
                  { borderColor: palette.divider, backgroundColor: `${palette.textPrimary}0A` },
                ]}
              >
                <Text style={[styles.rowLabel, { color: palette.textPrimary }]}>
                  {labels.total}
                </Text>
                <View style={styles.figures}>
                  {figure(labels.qtyOrdered, totalQuantity(displayTotals.quantity_ordered), true)}
                  {figure(
                    labels.qtyDispatched,
                    totalQuantity(displayTotals.quantity_dispatched),
                    true
                  )}
                  {figure(
                    labels.qtyUndispatched,
                    totalQuantity(
                      displayTotals.quantity_ordered - displayTotals.quantity_dispatched
                    ),
                    true
                  )}
                  {figure(
                    labels.amountOrdered,
                    negligibleFixed2(displayTotals.amount_ordered),
                    true
                  )}
                  {figure(
                    labels.amountDispatched,
                    negligibleFixed2(displayTotals.amount_dispatched),
                    true
                  )}
                  {figure(
                    labels.amountUndispatched,
                    negligibleFixed2(
                      displayTotals.amount_ordered - displayTotals.amount_dispatched
                    ),
                    true
                  )}
                  {figure(
                    labels.paymentReceived,
                    negligibleFixed2(displayTotals.payment_received),
                    true
                  )}
                </View>
              </View>

              {collectionDistribution?.length ? (
                <View
                  style={[
                    styles.table,
                    { borderColor: palette.divider, backgroundColor: palette.paper },
                  ]}
                >
                  <Text style={[styles.tableTitle, { color: palette.textPrimary }]}>
                    {labels.collectionDistribution}
                  </Text>
                  {collectionDistribution.map((cd) => (
                    <View key={cd.id} style={[styles.tableRow, { borderColor: palette.divider }]}>
                      <Text style={[styles.flex, { color: palette.textPrimary }]}>{cd.name}</Text>
                      <Text style={{ color: palette.textPrimary }}>
                        {negligibleFixed2(cd.amount)}
                      </Text>
                    </View>
                  ))}
                  <View style={[styles.tableRow, { borderColor: palette.divider }]}>
                    <Text style={[styles.flex, styles.bold, { color: palette.textPrimary }]}>
                      {labels.total}
                    </Text>
                    <Text style={[styles.bold, { color: palette.textPrimary }]}>
                      {negligibleFixed2(
                        collectionDistribution.reduce((sum, cd) => sum + (cd.amount || 0), 0)
                      )}
                    </Text>
                  </View>
                </View>
              ) : null}
            </View>
          )
        ) : null}
      </ScrollView>

      {showPdf && rows && rows.length > 0 ? (
        <DocumentViewer
          title={labels.title}
          fileName="Product Sales Report"
          html={html}
          onDismiss={() => setShowPdf(false)}
          printSize={LANDSCAPE_PRINT_SIZE}
        />
      ) : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')}>
          {notice}
        </Snackbar>
      </Portal>
    </ReportModal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center' },
  centerCaption: { fontSize: 12, textAlign: 'center', marginBottom: 4 },
  progress: { marginTop: 8 },
  empty: { textAlign: 'center', marginTop: 16 },
  cards: { gap: 8, marginTop: 8 },
  card: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 8 },
  rowLabel: { fontFamily: fonts.semiBold },
  caption: { fontSize: 12 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  figure: { width: '33.33%', paddingRight: 6 },
  bold: { fontFamily: fonts.bold },
  table: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  tableTitle: { fontFamily: fonts.semiBold, padding: 12 },
  tableRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
