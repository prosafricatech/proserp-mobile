import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Checkbox, Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import {
  procurementReportsApi,
  type StockByCostCenterFilters,
} from '../../../api/modules/procurement/reports/services';
import { useAuth } from '../../../auth/AuthProvider';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../components/form/DateTimeInput';
import FrozenColumnsReportGrid, {
  type GridCell,
  type GridColumn,
  type GridRow,
} from '../../../components/reports/FrozenColumnsReportGrid';
import { dictionary } from '../../../i18n';
import { shareExcel } from '../../../lib/files/share';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import { useStoreOptions } from '../shared/useProcurementOptions';
import ReportActions from '../../../components/common/ReportActions';
import { LANDSCAPE_PRINT_SIZE } from './shared/reportHtml';
import ReportMultiSelect from './shared/ReportMultiSelect';
import { useProductCategoryOptions, useUserCostCenters } from './shared/reportOptions';
import {
  formatStockAmount,
  formatStockQuantity,
  stockByCostCenterHtml,
} from './stockByCostCenterHtml';

const dict = dictionary.procurement.reports.procurementReports.stockByCostCenter;

type ReportStore = { id: number; name: string } | null;

// Port of live-repo procurement/reports/StockByCostCenterReport.jsx. Without `store` this is the
// organisation-wide report, one column per main store. With a store (the store profile's
// reports) it shows how that store's stock is spread over itself and its sub stores.
export function StockByCostCenterReport({ store = null }: { store?: ReportStore }) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser } = useAuth();
  const organization = authOrganization?.organization;
  const userCostCenters = useUserCostCenters();
  const categories = useProductCategoryOptions();
  const storesQuery = useStoreOptions(!store);

  // ===== Filters =====
  // Empty means every cost center the user can see, including stock with none assigned.
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>([]);
  const [storeIds, setStoreIds] = useState<number[]>([]);
  const [categoryIds, setCategoryIds] = useState<number[]>([]);
  const [asAt, setAsAt] = useState(() => dayjs().toISOString());
  const [showZeroBalance, setShowZeroBalance] = useState(false);

  const buildFilters = (): StockByCostCenterFilters => ({
    cost_center_ids: costCenters.map((cc) => Number(cc.id)),
    store_id: store?.id,
    store_ids: !store && storeIds.length > 0 ? storeIds : undefined,
    product_category_ids: categoryIds.length > 0 ? categoryIds : undefined,
    as_at: asAt,
    show_zero_balance: showZeroBalance,
  });

  // ===== Report query =====
  const [applied, setApplied] = useState<StockByCostCenterFilters | null>(null);
  const reportQuery = useQuery({
    queryKey: ['procurement', organization?.id, 'reports', 'stockByCostCenter', applied],
    queryFn: () => procurementReportsApi.stockByCostCenter(applied as StockByCostCenterFilters),
    enabled: !!applied,
  });
  const report = reportQuery.data;
  const hasProducts = !!report?.products?.length;

  const [showPdf, setShowPdf] = useState(false);
  const onFilter = () => {
    const filters = buildFilters();
    if (applied && JSON.stringify(applied) === JSON.stringify(filters)) void reportQuery.refetch();
    else setApplied(filters);
    setShowPdf(false);
  };

  // ===== Excel (built by the backend) =====
  const [downloading, setDownloading] = useState(false);
  const [notice, setNotice] = useState('');
  const downloadExcel = async () => {
    setDownloading(true);
    try {
      const data = await procurementReportsApi.stockByCostCenterExcel(buildFilters());
      await shareExcel(
        data,
        `${store ? dict.distributionTitle : dict.title} ${readableDate(asAt, true)}.xlsx`
      );
    } catch {
      setNotice(dict.excelError);
    } finally {
      setDownloading(false);
    }
  };

  // ===== PDF =====
  const html = useMemo(
    () =>
      showPdf && report && organization
        ? stockByCostCenterHtml({
            report,
            store,
            organization,
            accessibleCostCenters: userCostCenters,
            userName: authUser?.user?.name ?? '',
          })
        : null,
    [showPdf, report, store, organization, userCostCenters, authUser?.user?.name]
  );

  // ===== On-screen table =====
  const grid = useMemo(() => {
    if (!report) return null;
    const withValues = !!report.with_values;
    const frozen: GridColumn[] = [
      { key: 'product', label: dict.product, width: 150 },
      { key: 'unit', label: dict.unit, width: 56 },
    ];
    const columns: GridColumn[] = [
      ...report.stores.map((column) => ({
        key: `store-${column.id}`,
        label: column.direct ? `${column.name} (${dict.direct})` : column.name,
        width: 110,
        align: 'right' as const,
      })),
      { key: 'total', label: dict.total, width: 100, align: 'right' },
      ...(withValues
        ? [
            { key: 'rate', label: dict.latestRate, width: 110, align: 'right' as const },
            { key: 'value', label: dict.estimatedValue, width: 130, align: 'right' as const },
          ]
        : []),
    ];
    const flagged = `${palette.error}26`;
    const rows: GridRow[] = report.products.map((product) => ({
      key: String(product.id),
      background: product.value_flag ? flagged : undefined,
      frozen: [product.name, product.measurement_unit?.symbol ?? ''],
      cells: [
        ...report.stores.map((column): GridCell => {
          const balance = product.store_balances[column.id] ?? 0;
          return {
            text: formatStockQuantity(balance),
            color:
              balance < 0
                ? palette.error
                : balance === 0
                  ? `${palette.textSecondary}99`
                  : undefined,
          };
        }),
        { text: formatStockQuantity(product.total_balance), bold: true },
        ...(withValues
          ? [
              formatStockAmount(product.latest_rate),
              {
                text: formatStockAmount(product.total_value),
                bold: true,
                icon: product.value_flag
                  ? { source: 'alert-outline', color: palette.error }
                  : undefined,
              },
            ]
          : []),
      ],
    }));
    const footer = withValues
      ? {
          frozen: [dict.total, ''],
          cells: [...columns.slice(0, -1).map(() => ''), formatStockAmount(report.total_value)],
        }
      : undefined;
    return { frozen, columns, rows, footer };
  }, [report, palette]);

  const mainStores = (storesQuery.data ?? []).map((option) => ({
    id: option.id,
    label: option.name,
  }));
  const flagged = !!report?.with_values && !!report.products.some((product) => product.value_flag);

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: palette.textPrimary }]}>
          {store ? `${dict.distributionTitle} - ${store.name}` : dict.title}
        </Text>
        <Text style={[styles.note, { color: palette.textSecondary }]}>
          {store ? dict.distributionNote : dict.mainStoresNote}
        </Text>

        <CostCenterMultiSelect
          label={dict.costCenters}
          value={costCenters}
          onChange={setCostCenters}
        />
        {!store ? (
          <ReportMultiSelect
            label={dict.stores}
            options={mainStores}
            value={storeIds}
            onChange={setStoreIds}
            loading={storesQuery.isLoading}
          />
        ) : null}
        <ReportMultiSelect
          label={dict.productCategories}
          options={categories.options}
          value={categoryIds}
          onChange={setCategoryIds}
          loading={categories.isLoading}
        />
        <DateTimeInput
          label={dict.asAt}
          value={asAt}
          onChange={(value) => value && setAsAt(value)}
          maxDate={dayjs().toISOString()}
        />
        <Checkbox.Item
          label={dict.showZeroBalance}
          status={showZeroBalance ? 'checked' : 'unchecked'}
          onPress={() => setShowZeroBalance((shown) => !shown)}
          position="leading"
          labelStyle={styles.checkboxLabel}
          style={styles.checkbox}
        />

        <ReportActions
          actionLabel={dict.filter}
          loading={reportQuery.isFetching}
          onAction={onFilter}
          onExcel={hasProducts ? () => void downloadExcel() : undefined}
          exportingExcel={downloading}
          onPdf={hasProducts ? () => setShowPdf(true) : undefined}
        />

        {reportQuery.isFetching ? (
          <ProgressBar indeterminate style={styles.progress} />
        ) : reportQuery.isError ? (
          <Text style={[styles.center, { color: palette.error }]}>{dict.fetchError}</Text>
        ) : report && !hasProducts ? (
          <Text style={[styles.center, { color: palette.textSecondary }]}>{dict.noResults}</Text>
        ) : grid ? (
          <View style={styles.table}>
            <FrozenColumnsReportGrid
              frozen={grid.frozen}
              columns={grid.columns}
              rows={grid.rows}
              footer={grid.footer}
            />
            {flagged ? (
              <Text style={[styles.note, { color: palette.error }]}>{dict.valueWarning}</Text>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      {showPdf && hasProducts && report ? (
        <DocumentViewer
          title={store ? `${dict.distributionTitle} - ${store.name}` : dict.title}
          fileName={`${store ? dict.distributionTitle : dict.title} ${readableDate(report.filters.as_at, true)}`}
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
    </View>
  );
}

export default StockByCostCenterReport;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center' },
  note: { fontSize: 13, textAlign: 'center' },
  checkbox: { paddingHorizontal: 0 },
  checkboxLabel: { textAlign: 'left' },
  progress: { marginTop: 8 },
  center: { textAlign: 'center', marginTop: 16 },
  table: { marginTop: 16, gap: 8 },
});
