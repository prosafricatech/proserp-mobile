import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Checkbox, Icon, Switch, Text } from 'react-native-paper';
import { productCategoriesApi } from '../../../../api/modules/procurement/productCategories/services';
import {
  storeStockApi,
  type StockReportParams,
  type StockSortField,
} from '../../../../api/modules/procurement/stores/stock/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { ErrorState, Loading } from '../../../../components/common/ScreenState';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { SelectInput } from '../../../../components/form/SelectField';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { procurementOptionsKey } from '../../shared/useProcurementOptions';
import { useStoreProfile } from '../profile/StoreProfileProvider';
import ClearableSelect from '../shared/ClearableSelect';
import { storeChoiceOptions, storeChoices, type StoreChoice } from '../shared/dashboardStores';
import OptionsMultiSelect from '../shared/OptionsMultiSelect';
import ReportDialog from '../shared/ReportDialog';
import { PRINT_SIZES } from '../shared/reportHelpers';
import ReportViewToggle, { type ReportView } from '../shared/ReportViewToggle';
import { storeReportKey } from '../shared/storeKeys';
import { stockReportHtml } from './stockReportHtml';
import StockReportOnScreen from './StockReportOnScreen';

const t = dictionary.procurementExtra.stores.stockReport;
const reportT = dictionary.procurementExtra.stores.reports;
const movementT = dictionary.procurement.reports.storeReports.stockMovementReport;

const SORT_FIELDS: StockSortField[] = ['item_name', 'brand', 'model', 'specifications', 'sku'];

type StoreRef = { id: number; name: string };

type Props = {
  onClose: () => void;
  // The dashboard copy picks its store instead of using the store profile.
  isFromDashboard?: boolean;
};

// Port of live-repo storeStock/StockReport.jsx: the store's stock as at a date, on screen, as
// a PDF and as Excel. Every filter change reloads the report, like web.
export default function StockReport(props: Props) {
  return props.isFromDashboard ? (
    <StockReportDialog {...props} activeStore={null} />
  ) : (
    <StoreStockReport {...props} />
  );
}

function StoreStockReport(props: Props) {
  const { activeStore } = useStoreProfile();
  return <StockReportDialog {...props} activeStore={activeStore ?? null} />;
}

function StockReportDialog({
  onClose,
  isFromDashboard = false,
  activeStore,
}: Props & { activeStore: StoreRef | null }) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const accessibleCostCenters: CostCenterOption[] = useMemo(
    () => authOrganization?.costCenters ?? [],
    [authOrganization?.costCenters]
  );
  const hasPermissionToView = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_REPORTS,
    PERMISSIONS.STORE_VALUES,
  ]);

  // ---------- filters ----------
  const [now] = useState(() => dayjs().toISOString());
  const [asAt, setAsAt] = useState<string | null>(now);
  const [store, setStore] = useState<StoreChoice | null>(null);
  // Web validates the dashboard store when it changes and on Filter.
  const [storeTouched, setStoreTouched] = useState(false);
  const [costCenterSelection, setCostCenterSelection] = useState<CostCenterOption[]>([]);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [showZeroBalance, setShowZeroBalance] = useState<0 | 1>(0);
  const [sortBy, setSortBy] = useState<StockSortField>('item_name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [includeChildren, setIncludeChildren] = useState(true);
  const [withDetails, setWithDetails] = useState(false);
  const [view, setView] = useState<ReportView>('screen');

  // No cost center picked means all of them (web keeps the whole list in costCenter).
  const costCenter = costCenterSelection.length ? costCenterSelection : accessibleCostCenters;
  const storeId = isFromDashboard ? (store?.id ?? null) : (activeStore?.id ?? null);
  const reportStore: StoreRef | null = isFromDashboard ? store : activeStore;

  // ---------- options ----------
  const categoriesQuery = useQuery({
    queryKey: procurementOptionsKey(organizationId, 'productCategories'),
    queryFn: productCategoriesApi.options,
  });
  const categoryOptions = useMemo(
    () =>
      (categoriesQuery.data ?? []).map((category) => ({
        value: String(category.id),
        label: category.name,
      })),
    [categoriesQuery.data]
  );
  const productCategories = useMemo(
    () =>
      categoryIds
        .map((id) => (categoriesQuery.data ?? []).find((category) => String(category.id) === id))
        .filter((category): category is { id: number; name: string } => !!category),
    [categoryIds, categoriesQuery.data]
  );
  const stores = useMemo(() => storeChoices(authOrganization?.stores), [authOrganization?.stores]);

  // ---------- report data ----------
  const params: StockReportParams = {
    as_at: asAt ?? '',
    store_id: storeId,
    cost_center_ids: costCenter.map((item) => item.id),
    ...(categoryIds.length ? { product_category_ids: categoryIds.map(Number) } : {}),
    show_zero_balance: showZeroBalance,
    sort_by: sortBy,
    sort_direction: sortDirection,
    include_children: includeChildren,
  };
  // Web loads on open and again on every filter change. The dashboard copy waits for a store
  // (web requests /stores/null/stock_list and fails).
  const stockQuery = useQuery({
    queryKey: storeReportKey(organizationId, 'stockReport', params),
    queryFn: () => storeStockApi.report(params),
    enabled: !!storeId,
  });
  const stockAvailable = useMemo(() => stockQuery.data ?? [], [stockQuery.data]);
  const isFetching = stockQuery.isFetching;
  const hasRows = !isFetching && stockAvailable.length > 0;

  // ---------- export ----------
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');

  const exportExcel = async () => {
    setExporting(true);
    try {
      // exceljs is large: load the exporter only when it is needed.
      const { exportStockReportToExcel } =
        await import('../../../../lib/excel/exporters/storeStockReport');
      const buffer = await exportStockReportToExcel({
        stockData: stockAvailable,
        authObject: { authOrganization, authUser },
        store: reportStore,
        productCategories,
        costCenter,
        date: asAt,
        hasPermissionToView,
        withDetails,
      });
      await shareExcel(buffer, 'Stock-Report.xlsx');
    } catch {
      // Web only logs a failed export to the console.
      setNotice(reportT.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  const pdfHtml =
    view === 'pdf' && hasRows && authOrganization
      ? stockReportHtml({
          stockData: stockAvailable,
          organization: authOrganization.organization,
          accessibleCostCenters,
          userName: authUser?.user.name ?? '',
          storeName: reportStore?.name,
          productCategories,
          costCenter,
          date: asAt,
          hasPermissionToView,
          withDetails,
        })
      : null;

  return (
    <ReportDialog
      title={dictionary.procurement.reports.storeReports.stockReport}
      closeLabel={movementT.close}
      onClose={onClose}
      notice={notice}
      noticeIsError
      onNoticeDismiss={() => setNotice('')}
    >
      {isFromDashboard ? (
        <ClearableSelect
          label={reportT.store}
          options={storeChoiceOptions(stores)}
          value={store ? String(store.id) : ''}
          error={storeTouched && !store ? movementT.storeRequired : undefined}
          onChange={(option) => {
            setStoreTouched(true);
            setStore(
              option ? (stores.find((item) => String(item.id) === option.value) ?? null) : null
            );
          }}
        />
      ) : null}

      <CostCenterMultiSelect
        label={movementT.costAndProfitCenters}
        value={costCenterSelection}
        onChange={setCostCenterSelection}
      />

      <OptionsMultiSelect
        label={movementT.productCategories}
        options={categoryOptions}
        values={categoryIds}
        onChange={setCategoryIds}
      />

      <DateTimeInput
        label={t.asAt}
        value={asAt}
        minDate={authOrganization?.organization.recording_start_date}
        maxDate={now}
        onChange={setAsAt}
      />

      <Checkbox.Item
        label={t.includeZeroStock}
        status={showZeroBalance === 1 ? 'checked' : 'unchecked'}
        onPress={() => setShowZeroBalance(showZeroBalance === 1 ? 0 : 1)}
        position="leading"
        labelStyle={styles.checkboxLabel}
        style={styles.checkbox}
      />

      <SelectInput
        label={t.sortBy}
        options={SORT_FIELDS.map((field) => ({ value: field, label: t.sortFields[field] }))}
        value={sortBy}
        onChange={(option) => setSortBy((option.value as StockSortField) || 'item_name')}
      />
      <SelectInput
        label={t.sortDirection}
        options={(['asc', 'desc'] as const).map((direction) => ({
          value: direction,
          label: t.directions[direction],
        }))}
        value={sortDirection}
        onChange={(option) => setSortDirection((option.value as 'asc' | 'desc') || 'asc')}
      />

      <View style={styles.switchRow}>
        <Switch value={includeChildren} onValueChange={setIncludeChildren} />
        <Text style={{ color: palette.textPrimary }}>{movementT.includeSubstores}</Text>
      </View>
      <View style={styles.switchRow}>
        <Switch
          value={withDetails}
          onValueChange={(value) => {
            setWithDetails(value);
            // Web goes back to the On-Screen tab when details are switched on.
            if (value) setView('screen');
          }}
        />
        <Text style={{ color: palette.textPrimary }}>{movementT.withMoreDetails}</Text>
      </View>

      <View style={styles.actions}>
        <Button
          mode="contained"
          icon="microsoft-excel"
          buttonColor={palette.success}
          loading={exporting}
          disabled={exporting || (isFromDashboard && !storeId)}
          onPress={() => void exportExcel()}
        >
          {reportT.excel}
        </Button>
        <Button
          mode="contained"
          loading={isFetching}
          disabled={isFetching}
          onPress={() => {
            if (!storeId) setStoreTouched(true);
            else void stockQuery.refetch();
          }}
        >
          {movementT.filter}
        </Button>
      </View>

      {hasRows ? <ReportViewToggle value={view} onChange={setView} /> : null}

      {isFetching ? <Loading /> : null}
      {!isFetching && stockQuery.isError ? (
        <ErrorState error={stockQuery.error} onRetry={() => void stockQuery.refetch()} />
      ) : null}

      {hasRows && withDetails ? (
        <View style={styles.details}>
          <Icon source="chart-box-outline" size={40} color={palette.textSecondary} />
          <Text style={[styles.detailsHeading, { color: palette.textSecondary }]}>
            {t.detailsHeading}
          </Text>
          <Text style={[styles.detailsBody, { color: palette.textSecondary }]}>
            {t.detailsBody}
          </Text>
        </View>
      ) : null}
      {hasRows && !withDetails ? (
        <StockReportOnScreen stockData={stockAvailable} hasPermissionToView={hasPermissionToView} />
      ) : null}

      {pdfHtml ? (
        <DocumentViewer
          title={dictionary.procurement.reports.storeReports.stockReport}
          // WEB-QUIRK: the dashboard copy names the PDF after the store only.
          fileName={
            isFromDashboard
              ? (reportStore?.name ?? '')
              : `${activeStore?.name} Stock Report ${readableDate(dayjs().toISOString())}`
          }
          html={pdfHtml}
          printSize={withDetails ? PRINT_SIZES.a4Landscape : PRINT_SIZES.a4Portrait}
          onDismiss={() => setView('screen')}
        />
      ) : null}
    </ReportDialog>
  );
}

const styles = StyleSheet.create({
  checkbox: { paddingHorizontal: 0 },
  checkboxLabel: { textAlign: 'left' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  details: { alignItems: 'center', gap: 8, paddingVertical: 24, paddingHorizontal: 16 },
  detailsHeading: { fontFamily: fonts.semiBold, fontSize: 16, textAlign: 'center' },
  detailsBody: { textAlign: 'center' },
});
