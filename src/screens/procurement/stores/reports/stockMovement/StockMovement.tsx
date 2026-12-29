import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Switch, Text } from 'react-native-paper';
import { productCategoriesApi } from '../../../../../api/modules/procurement/productCategories/services';
import {
  storeStockApi,
  type StockMovementParams,
} from '../../../../../api/modules/procurement/stores/stock/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import { ErrorState, Loading } from '../../../../../components/common/ScreenState';
import DocumentViewer from '../../../../../components/documents/DocumentViewer';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import { MODULES } from '../../../../../constants/modules';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary } from '../../../../../i18n';
import { shareExcel } from '../../../../../lib/files/share';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';
import { procurementOptionsKey } from '../../../shared/useProcurementOptions';
import { useStoreProfile } from '../../profile/StoreProfileProvider';
import ClearableSelect from '../../shared/ClearableSelect';
import { storeChoiceOptions, storeChoices, type StoreChoice } from '../../shared/dashboardStores';
import type { NoticeState } from '../../shared/Notice';
import OptionsMultiSelect from '../../shared/OptionsMultiSelect';
import ReportDialog from '../../shared/ReportDialog';
import { getEmptyMovementKeys, PRINT_SIZES } from '../../shared/reportHelpers';
import ReportViewToggle from '../../shared/ReportViewToggle';
import { storeReportKey } from '../../shared/storeKeys';
import { stockMovementHtml } from './stockMovementHtml';
import StockMovementOnScreen from './StockMovementOnScreen';

const dict = dictionary.procurement.reports.storeReports.stockMovementReport;

type ReportStore = { id: number | null; name: string };

type Props = {
  toggleOpen: (open: boolean) => void;
  // Dormant stock: the same report over the last three months by default.
  dormantStock?: boolean;
  // The dashboard and procurement reports copies pick a store (or every store) instead of
  // using the store profile.
  isFromDashboard?: boolean;
};

// Port of live-repo reports/stockMovement/StockMovement.jsx: stock movement (or dormant
// stock) over a period, on screen, as a PDF and as Excel.
export default function StockMovement(props: Props) {
  return props.isFromDashboard ? (
    <StockMovementReport {...props} activeStore={null} />
  ) : (
    <StoreStockMovement {...props} />
  );
}

function StoreStockMovement(props: Props) {
  const { activeStore } = useStoreProfile();
  return <StockMovementReport {...props} activeStore={activeStore ?? null} />;
}

function StockMovementReport({
  toggleOpen,
  dormantStock = false,
  isFromDashboard = false,
  activeStore,
}: Props & { activeStore: { id: number; name: string } | null }) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser, checkOrganizationPermission, organizationHasSubscribed } =
    useAuth();
  const organizationId = authOrganization?.organization.id;
  const financePersonnel = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_REPORTS,
    PERMISSIONS.STORE_VALUES,
  ]);
  const hasManufacturing = organizationHasSubscribed(MODULES.MANUFACTURING_AND_PROCESSING);

  // ---------- filters ----------
  const [from, setFrom] = useState<string | null>(() =>
    dormantStock
      ? dayjs().subtract(3, 'months').toISOString()
      : dayjs().startOf('day').toISOString()
  );
  const [to, setTo] = useState<string | null>(() => dayjs().toISOString());
  const [store, setStore] = useState<StoreChoice | null>(null);
  // Empty means every cost center the user can see, including stock with none assigned.
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>([]);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [includeChildren, setIncludeChildren] = useState(true);
  const [withDetails, setWithDetails] = useState(false);
  const [hideEmptyColumns, setHideEmptyColumns] = useState(true);
  const [showPdf, setShowPdf] = useState(false);

  const storeId = isFromDashboard ? (store?.id ?? null) : (activeStore?.id ?? null);
  // With no store picked on the dashboard the report covers every store.
  const reportStore: ReportStore | null = isFromDashboard
    ? (store ?? { id: null, name: dict.allStores })
    : activeStore;

  // Web prints the English title in the Excel file and the translated one on screen and in
  // the PDF.
  const reportTitle = dormantStock ? 'Dormant Stock' : 'Stock Movement';
  const displayReportTitle = dormantStock ? dict.dormantStock : dict.stockMovement;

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
  const commonParams = {
    from,
    to,
    store_id: storeId,
    cost_center_ids: costCenters.map((costCenter) => costCenter.id),
    ...(categoryIds.length ? { product_category_ids: categoryIds.map(Number) } : {}),
  };

  // Fetched on Filter or when a switch reloads it, with the filters as they were then (web
  // getMovements).
  const [applied, setApplied] = useState<StockMovementParams | null>(null);
  const movementsQuery = useQuery({
    queryKey: storeReportKey(
      organizationId,
      dormantStock ? 'dormantStock' : 'stockMovement',
      applied
    ),
    queryFn: () =>
      applied!.store_id
        ? storeStockApi.movement(applied!, dormantStock)
        : storeStockApi.movementAllStores(applied!, dormantStock),
    enabled: !!applied,
  });
  const data = movementsQuery.data;
  const isFetching = movementsQuery.isFetching;
  const hasRows = !isFetching && (data?.movements?.length ?? 0) > 0;

  const load = (params: StockMovementParams) => {
    if (applied && JSON.stringify(applied) === JSON.stringify(params)) {
      void movementsQuery.refetch();
    } else {
      setApplied(params);
    }
  };

  // Web Filter submits the form values.
  // WEB-QUIRK: they leave with_details out, so Filter returns the plain movements even with
  // details on (only the switches send it).
  const filter = () =>
    load({ ...commonParams, isFromDashboard, include_children: includeChildren });

  // Web buildFilters: what the switches reload with.
  const reload = (overrides: Partial<StockMovementParams>) =>
    load({
      ...commonParams,
      include_children: includeChildren,
      with_details: withDetails,
      ...overrides,
    });

  const emptyKeys = useMemo(
    () => (hideEmptyColumns ? getEmptyMovementKeys(data?.movements) : new Set<string>()),
    [hideEmptyColumns, data?.movements]
  );

  // ---------- export ----------
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState<NoticeState | null>(null);

  const exportExcel = async () => {
    setExporting(true);
    try {
      // exceljs is large: load the exporter only when it is needed.
      const { exportStockMovementReportToExcel } =
        await import('../../../../../lib/excel/exporters/storeStockMovement');
      const buffer = await exportStockMovementReportToExcel({
        organizationHasSubscribed: hasManufacturing,
        productCategories,
        movementsData: data,
        authOrganization,
        user: authUser?.user,
        checkOrganizationPermission: financePersonnel,
        store: reportStore,
        reportTitle,
        withDetails,
        hideEmptyColumns,
      });
      // WEB-QUIRK: web dates the file with readableDate(filters.as_at), and this report has no
      // as_at, so the file carries the export time.
      await shareExcel(
        buffer,
        `${dormantStock ? 'Dormant-Stock' : 'Stock-Movement'} ${readableDate(undefined, true)}.xlsx`
      );
      setNotice({ message: dict.excelExported });
    } catch {
      setNotice({ message: dict.excelExportError, isError: true });
    } finally {
      setExporting(false);
    }
  };

  const pdfHtml =
    showPdf && !withDetails && hasRows && data && authOrganization
      ? stockMovementHtml({
          movementsData: data,
          organization: authOrganization.organization,
          accessibleCostCenters: authOrganization.costCenters,
          userName: authUser?.user.name ?? '',
          storeName: reportStore?.name,
          reportTitle: displayReportTitle,
          productCategories,
          hasManufacturing,
          financePersonnel,
          emptyKeys,
        })
      : null;

  return (
    <ReportDialog
      title={displayReportTitle}
      closeLabel={dict.close}
      onClose={() => toggleOpen(false)}
      notice={notice?.message}
      noticeIsError={notice?.isError}
      onNoticeDismiss={() => setNotice(null)}
    >
      {categoriesQuery.isLoading ? (
        <Loading />
      ) : (
        <>
          {isFromDashboard ? (
            <ClearableSelect
              label={dict.storeOrAll}
              options={storeChoiceOptions(stores)}
              value={store ? String(store.id) : ''}
              onChange={(option) =>
                setStore(
                  option ? (stores.find((item) => String(item.id) === option.value) ?? null) : null
                )
              }
            />
          ) : null}

          <CostCenterMultiSelect
            label={dict.costAndProfitCenters}
            value={costCenters}
            onChange={setCostCenters}
          />

          <OptionsMultiSelect
            label={dict.productCategories}
            options={categoryOptions}
            values={categoryIds}
            onChange={setCategoryIds}
          />

          <DateTimeInput
            label={dict.fromDate}
            value={from}
            minDate={authOrganization?.organization.recording_start_date}
            maxDate={dayjs().toISOString()}
            onChange={setFrom}
          />
          <DateTimeInput
            label={dict.toDate}
            value={to}
            minDate={authOrganization?.organization.recording_start_date}
            maxDate={dayjs().toISOString()}
            onChange={setTo}
          />

          <View style={styles.switchRow}>
            <Switch
              value={includeChildren}
              onValueChange={(next) => {
                setIncludeChildren(next);
                reload({ include_children: next });
              }}
            />
            <Text style={{ color: palette.textPrimary }}>{dict.includeSubstores}</Text>
          </View>
          {financePersonnel ? (
            <View style={styles.switchRow}>
              <Switch
                value={withDetails}
                onValueChange={(next) => {
                  setWithDetails(next);
                  // The detailed view is Excel only, so leave the PDF preview.
                  if (next) setShowPdf(false);
                  reload({ with_details: next });
                }}
              />
              <Text style={{ color: palette.textPrimary }}>{dict.withMoreDetails}</Text>
            </View>
          ) : null}
          <View style={styles.switchRow}>
            <Switch value={hideEmptyColumns} onValueChange={setHideEmptyColumns} />
            <Text style={{ color: palette.textPrimary }}>{dict.hideEmptyColumns}</Text>
          </View>

          <View style={styles.actions}>
            {hasRows ? (
              <Button
                mode="contained"
                icon="microsoft-excel"
                buttonColor={palette.success}
                loading={exporting}
                disabled={exporting}
                onPress={() => void exportExcel()}
              >
                {dictionary.procurementExtra.stores.reports.excel}
              </Button>
            ) : null}
            <Button mode="contained" loading={isFetching} disabled={isFetching} onPress={filter}>
              {dict.filter}
            </Button>
          </View>

          {hasRows && !withDetails ? (
            <ReportViewToggle
              value={showPdf ? 'pdf' : 'screen'}
              onChange={(view) => setShowPdf(view === 'pdf')}
            />
          ) : null}

          {isFetching ? <Loading /> : null}
          {!isFetching && movementsQuery.isError ? (
            <ErrorState
              error={movementsQuery.error}
              onRetry={() => void movementsQuery.refetch()}
            />
          ) : null}

          {hasRows && data && authOrganization ? (
            <StockMovementOnScreen
              movementsData={data}
              organization={authOrganization.organization}
              financePersonnel={financePersonnel}
              hasManufacturing={hasManufacturing}
              emptyKeys={emptyKeys}
              withDetails={withDetails}
            />
          ) : null}
        </>
      )}

      {pdfHtml ? (
        <DocumentViewer
          title={displayReportTitle}
          fileName={`${reportStore?.name} ${dormantStock ? 'Dormant Stock' : 'Stock Movement'} ${readableDate(
            from ?? undefined
          )}-${readableDate(to ?? undefined)}`}
          html={pdfHtml}
          printSize={PRINT_SIZES.a3Landscape}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </ReportDialog>
  );
}

const styles = StyleSheet.create({
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
});
