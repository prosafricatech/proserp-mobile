import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import { posReportsApi } from '../../../../api/modules/pos/reports/services';
import type { TopProductsParams, TopProductsTop } from '../../../../api/modules/pos/reports/types';
import { useAuth } from '../../../../auth/AuthProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { SelectInput } from '../../../../components/form/SelectField';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { fixed2 } from '../shared/amounts';
import MultiSelect from '../../../../components/form/MultiSelect';
import ReportActions from '../../../../components/common/ReportActions';
import ReportModal from '../shared/ReportModal';
import ReportNotice from '../shared/ReportNotice';
import { useSalesPeople, useUserCostCenters } from '../shared/reportOptions';
import { topProductsHtml } from './topProductsHtml';

const t = dictionary.posExtra.reports.topProducts;
const common = dictionary.posExtra.reports.common;

// Web topOptions: the English name also heads the table and names the Excel file.
const TOP_OPTIONS: { name: string; label: string; value: TopProductsTop }[] = [
  { name: 'Products', label: t.products, value: 'products' },
  { name: 'Categories', label: t.categories, value: 'product categories' },
  { name: 'Brands', label: t.brands, value: 'brands' },
];
const ORDER_BY_OPTIONS = [
  { value: 'profit', label: t.orderProfit },
  { value: 'revenue', label: t.orderSales },
  { value: 'quantity', label: t.orderQuantity },
  { value: 'cogs', label: t.orderCogs },
  { value: 'margin', label: t.orderMargin },
];
const ORDER_OPTIONS = [
  { value: 'desc', label: t.desc },
  { value: 'asc', label: t.asc },
];
const LIMIT_OPTIONS = ['5', '10', '20', '50', '100'].map((value) => ({ value, label: value }));

// Port of live-repo pos/reports/topProducts/TopProductsReport.tsx: the best (or worst) products,
// categories or brands of a period by profit, sales, quantity, CoGS or margin.
export default function TopProductsReport({ onClose }: { onClose: () => void }) {
  const { palette } = useAppTheme();
  const { authUser, authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const user = authUser?.user;
  const costCenters = useUserCostCenters();
  const salesPersons = useSalesPeople();

  // ===== Filters =====
  const [from, setFrom] = useState(() => dayjs().startOf('month').toISOString());
  const [to, setTo] = useState(() => dayjs().endOf('day').toISOString());
  const [top, setTop] = useState<TopProductsTop>('products');
  const [orderBy, setOrderBy] = useState('profit');
  const [orderDirection, setOrderDirection] = useState('desc');
  const [limit, setLimit] = useState('10');
  const [salesPersonsSelected, setSalesPersonsSelected] = useState<string[]>([]);

  const costCenterIds =
    user?.is_admin || checkOrganizationPermission(PERMISSIONS.COST_CENTERS_ALL)
      ? ('all' as const)
      : costCenters.map((cc) => cc.id);

  // ===== Report query (web ['topProductsReport', queryParams]) =====
  const [queryParams, setQueryParams] = useState<TopProductsParams | null>(null);
  const reportQuery = useQuery({
    queryKey: ['pos', organization?.id, 'topProductsReport', queryParams],
    queryFn: () => posReportsApi.productSales(queryParams as TopProductsParams),
    enabled: !!queryParams,
  });
  const rows = useMemo(() => reportQuery.data ?? [], [reportQuery.data]);
  const isFetching = reportQuery.isFetching;

  const [showPdf, setShowPdf] = useState(false);
  const handleGenerate = () => {
    setShowPdf(false);
    // Web sets the same params object again, so pressing Generate twice does not reload.
    setQueryParams({
      from,
      to,
      top,
      order_by: orderBy,
      order_direction: orderDirection,
      limit,
      cost_center_ids: costCenterIds,
      sales_persons: salesPersonsSelected,
    });
  };

  const selectedTop = TOP_OPTIONS.find((option) => option.value === top)?.name || top;

  // ===== Excel (built on the device) and PDF =====
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  // WEB-QUIRK: the Excel and PDF label the column with the Top now picked and list the sales
  // people now picked, and the file name uses the To date now in the filter, even when they
  // changed after Generate.
  const exportExcel = async () => {
    setExporting(true);
    try {
      // exceljs is large: load the exporter only when it is needed.
      const { exportProductSalesExcel } =
        await import('../../../../lib/excel/exporters/topProducts');
      const buffer = await exportProductSalesExcel({
        popularProducts: rows,
        organization,
        topProductsData: { params: queryParams || {}, costCenters, user: user?.name },
        selectedTop,
        salesPersonsSelected,
      });
      await shareExcel(buffer, `Top ${selectedTop} ${dayjs(to).format('YYYY-MM-DD')}.xlsx`);
    } catch {
      // Web does not report the failure.
      setNotice(common.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  const html = useMemo(
    () =>
      showPdf && rows.length > 0 && organization && queryParams
        ? topProductsHtml({
            organization,
            popularProducts: rows,
            params: queryParams,
            costCenters,
            printedBy: user?.name,
            selectedTop,
            salesPersonsSelected,
          })
        : null,
    [
      showPdf,
      rows,
      organization,
      queryParams,
      costCenters,
      user?.name,
      selectedTop,
      salesPersonsSelected,
    ]
  );

  const figure = (label: string, value: string, color?: string) => (
    <View style={styles.figure}>
      <Text style={[styles.caption, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={{ color: color ?? palette.textPrimary }}>{value}</Text>
    </View>
  );

  return (
    <ReportModal closeLabel={t.close} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: palette.textPrimary }]}>{t.title}</Text>

        <DateTimeInput label={t.from} value={from} onChange={(value) => setFrom(value ?? '')} />
        <DateTimeInput label={t.to} value={to} onChange={(value) => setTo(value ?? '')} />
        <SelectInput
          label={t.top}
          options={TOP_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
          value={top}
          onChange={(option) => setTop(option.value as TopProductsTop)}
        />
        <SelectInput
          label={t.orderBy}
          options={ORDER_BY_OPTIONS}
          value={orderBy}
          onChange={(option) => setOrderBy(option.value)}
        />
        <SelectInput
          label={t.order}
          options={ORDER_OPTIONS}
          value={orderDirection}
          onChange={(option) => setOrderDirection(option.value)}
        />
        <SelectInput
          label={t.limit}
          options={LIMIT_OPTIONS}
          value={limit}
          onChange={(option) => setLimit(option.value)}
        />
        <MultiSelect
          label={t.salesPersonAll}
          options={salesPersons.options}
          value={salesPersonsSelected}
          loading={salesPersons.isLoading}
          onChange={setSalesPersonsSelected}
        />

        <ReportActions
          actionLabel={t.generate}
          loading={isFetching}
          onAction={handleGenerate}
          onExcel={rows.length > 0 ? () => void exportExcel() : undefined}
          exportingExcel={exporting}
          onPdf={rows.length > 0 ? () => setShowPdf(true) : undefined}
        />

        {isFetching ? <ProgressBar indeterminate style={styles.progress} /> : null}

        {reportQuery.isError && !isFetching ? (
          <ReportNotice severity="error" message={common.loadFailed} />
        ) : queryParams && !isFetching && rows.length === 0 ? (
          <ReportNotice message={t.noData} />
        ) : rows.length > 0 ? (
          <View style={styles.cards}>
            {/* Web table header: the Top picked (Products, Categories or Brands). */}
            <Text style={[styles.caption, { color: palette.textSecondary }]}>
              {TOP_OPTIONS.find((option) => option.name === selectedTop)?.label ?? selectedTop}
            </Text>
            {rows.map((row, index) => (
              <View
                key={index}
                style={[
                  styles.card,
                  { borderColor: palette.divider, backgroundColor: palette.paper },
                ]}
              >
                <Text style={[styles.name, { color: palette.textPrimary }]}>{row.name}</Text>
                <View style={styles.figures}>
                  {figure(t.quantity, `${row.unit_symbol} ${row.quantity.toLocaleString('en-US')}`)}
                  {figure(t.revenue, fixed2(row.revenue))}
                  {figure(t.cogs, fixed2(row.cogs))}
                  {figure(t.profit, fixed2(row.profit))}
                  {figure(
                    t.margin,
                    row.revenue ? `${fixed2((row.profit * 100) / row.revenue)}%` : '-'
                  )}
                </View>
              </View>
            ))}
          </View>
        ) : !isFetching ? (
          <Text style={{ color: palette.textSecondary }}>{t.setFilters}</Text>
        ) : null}
      </ScrollView>

      {showPdf && rows.length > 0 ? (
        <DocumentViewer
          title={t.title}
          fileName="Top Product Sales"
          html={html}
          onDismiss={() => setShowPdf(false)}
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
  content: { padding: 16, gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center', marginBottom: 4 },
  progress: { marginTop: 8 },
  cards: { gap: 8, marginTop: 8 },
  card: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 6 },
  name: { fontFamily: fonts.semiBold },
  figures: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 4 },
  figure: { width: '33.33%', paddingRight: 6 },
  caption: { fontSize: 12 },
});
