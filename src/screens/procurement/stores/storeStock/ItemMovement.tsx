import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from 'react-native-paper';
import { productsApi } from '../../../../api/modules/procurement/products/services';
import type {
  ProductMovementsParams,
  ProductMovementsResponse,
} from '../../../../api/modules/procurement/stores/stock/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { ErrorState, Loading } from '../../../../components/common/ScreenState';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import type { exporItemMovement } from '../../../../lib/excel/exporters/productsItemMovement';
import { shareExcel } from '../../../../lib/files/share';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { productOptionLabel, useProductOptions } from '../../shared/useProcurementOptions';
import { useStoreProfile } from '../profile/StoreProfileProvider';
import ClearableSelect from '../shared/ClearableSelect';
import { storeChoiceOptions, storeChoices, type StoreChoice } from '../shared/dashboardStores';
import ReportDialog from '../shared/ReportDialog';
import { PRINT_SIZES } from '../shared/reportHelpers';
import ReportViewToggle from '../shared/ReportViewToggle';
import { storeReportKey } from '../shared/storeKeys';
import { itemMovementHtml } from './itemMovementHtml';
import ItemMovementOnScreen from './ItemMovementOnScreen';

const t = dictionary.procurementExtra.stores.itemMovement;
const reportT = dictionary.procurementExtra.stores.reports;
const movementT = dictionary.procurement.reports.storeReports.stockMovementReport;

type StoreRef = { id: number; name: string };

type Props = {
  // The stock row the report opens on (web productStock); none from the reports tab.
  productStock?: StoreRef | null;
  toggleOpen: (open: boolean) => void;
  // The dashboard copy picks its store instead of using the store profile.
  isFromDashboard?: boolean;
};

// Port of live-repo storeStock/ItemMovement.jsx: one product's movements over a period, on
// screen, as a PDF and as Excel. Used from the stock list, the store reports tab and (with
// isFromDashboard) the dashboard quick reports, which have no store profile.
export default function ItemMovement(props: Props) {
  return props.isFromDashboard ? (
    <ItemMovementReport {...props} activeStore={null} />
  ) : (
    <StoreItemMovement {...props} />
  );
}

function StoreItemMovement(props: Props) {
  const { activeStore } = useStoreProfile();
  return <ItemMovementReport {...props} activeStore={activeStore ?? null} />;
}

function ItemMovementReport({
  productStock = null,
  toggleOpen,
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
  const financePersonnel = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_REPORTS,
    PERMISSIONS.STORE_VALUES,
  ]);
  const baseCurrency = authOrganization?.base_currency;

  // ---------- filters ----------
  const [from, setFrom] = useState<string | null>(() => dayjs().startOf('day').toISOString());
  const [to, setTo] = useState<string | null>(() => dayjs().endOf('day').toISOString());
  const [productId, setProductId] = useState<number | null>(productStock?.id || null);
  const [productName, setProductName] = useState(productStock ? productStock.name : '');
  const [store, setStore] = useState<StoreChoice | null>(null);
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>([]);
  const [errors, setErrors] = useState<{ product?: string; store?: string }>({});

  const storeId = isFromDashboard ? (store?.id ?? null) : (activeStore?.id ?? null);
  // Clearing the cost centers sends every accessible one: some backend filters read [] as
  // "match none".
  const costCenterIds = (costCenters.length ? costCenters : accessibleCostCenters).map(
    (costCenter) => costCenter.id
  );

  // ---------- options ----------
  const productsQuery = useProductOptions();
  const inventoryProducts = useMemo(
    () => (productsQuery.data ?? []).filter((product) => product.type === 'Inventory'),
    [productsQuery.data]
  );
  const productOptions = useMemo(
    () =>
      inventoryProducts.map((product) => ({
        value: String(product.id),
        label: productOptionLabel(product),
      })),
    [inventoryProducts]
  );
  const stores = useMemo(() => storeChoices(authOrganization?.stores), [authOrganization?.stores]);

  // ---------- report data ----------
  // Fetched on Filter, with the filters as they were then (web getMovements).
  const [applied, setApplied] = useState<ProductMovementsParams | null>(null);
  const movementsQuery = useQuery({
    queryKey: storeReportKey(organizationId, 'itemMovement', applied),
    queryFn: () => productsApi.movements(applied!) as Promise<ProductMovementsResponse>,
    enabled: !!applied,
  });
  const data = movementsQuery.data;
  const isFetching = movementsQuery.isFetching;
  const hasRows = !isFetching && (data?.movements?.length ?? 0) > 0;

  const [showPdf, setShowPdf] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');

  const filter = () => {
    const nextErrors = {
      product: productId && productId > 0 ? undefined : reportT.productRequired,
      // WEB-QUIRK: web's yup `when` receives [isFromDashboard] (an array, always truthy), so the
      // store is required in the store profile too, where it is the active store.
      store: storeId ? undefined : movementT.storeRequired,
    };
    setErrors(nextErrors);
    if (nextErrors.product || nextErrors.store) return;

    const params: ProductMovementsParams = {
      isFromDashboard,
      from,
      to,
      product_id: productId!,
      store_id: storeId,
      cost_center_ids: costCenterIds,
    };
    if (applied && JSON.stringify(applied) === JSON.stringify(params)) {
      void movementsQuery.refetch();
    } else {
      setApplied(params);
    }
  };

  const exportExcel = async () => {
    setExporting(true);
    try {
      // Web exports whatever was fetched last ([] before the first Filter, which fails).
      const movementsData = (data ?? []) as Parameters<typeof exporItemMovement>[0];
      const { from: periodFrom, to: periodTo, product } = movementsData.filters;
      const reportPeriod = `${readableDate(periodFrom, true)} - ${readableDate(periodTo, true)}`;
      // exceljs is large: load the exporter only when it is needed.
      const exporter = await import('../../../../lib/excel/exporters/productsItemMovement');
      const buffer = await exporter.exporItemMovement({
        movementsData,
        authObject: { authOrganization, authUser },
        // WEB-QUIRK: web passes `store: isFromDashboard` (a boolean), so the store row of the
        // sheet is always blank.
        store: isFromDashboard,
        baseCurrency,
        financePersonnel,
      });
      await shareExcel(buffer, `${product.name}-Movement-${reportPeriod}.xlsx`);
    } catch {
      // Web only logs a failed export to the console.
      setNotice(reportT.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  const reportStoreName = isFromDashboard ? store?.name : activeStore?.name;
  const pdfHtml =
    showPdf && data && authOrganization
      ? itemMovementHtml({
          movementsData: data,
          organization: authOrganization.organization,
          accessibleCostCenters,
          userName: authUser?.user.name ?? '',
          storeName: reportStoreName,
          baseCurrency,
          financePersonnel,
        })
      : null;

  return (
    <ReportDialog
      title={format(t.title, { name: productName })}
      closeLabel={movementT.close}
      onClose={() => toggleOpen(false)}
      notice={notice}
      noticeIsError
      onNoticeDismiss={() => setNotice('')}
    >
      {isFromDashboard ? (
        <ClearableSelect
          label={reportT.store}
          options={storeChoiceOptions(stores)}
          value={store ? String(store.id) : ''}
          error={errors.store}
          onChange={(option) => {
            const choice = option
              ? (stores.find((item) => String(item.id) === option.value) ?? null)
              : null;
            setStore(choice);
            setErrors((current) => ({
              ...current,
              store: choice ? undefined : movementT.storeRequired,
            }));
          }}
        />
      ) : null}

      <ClearableSelect
        label={reportT.product}
        options={productOptions}
        value={productId ? String(productId) : ''}
        error={errors.product}
        onChange={(option) => {
          const product = option
            ? inventoryProducts.find((item) => String(item.id) === option.value)
            : undefined;
          setProductId(product?.id ?? null);
          setProductName(product?.name ?? '');
          setErrors((current) => ({
            ...current,
            product: product ? undefined : reportT.productRequired,
          }));
        }}
      />

      <DateTimeInput
        label={movementT.fromDate}
        value={from}
        minDate={authOrganization?.organization.recording_start_date}
        maxDate={to}
        onChange={setFrom}
      />
      <DateTimeInput label={movementT.toDate} value={to} minDate={from} onChange={setTo} />

      <CostCenterMultiSelect
        label={movementT.costAndProfitCenters}
        value={costCenters}
        onChange={setCostCenters}
      />

      <View style={styles.actions}>
        <Button
          mode="contained"
          icon="microsoft-excel"
          buttonColor={palette.success}
          loading={exporting}
          disabled={exporting || (isFromDashboard && !store) || !productId || isFetching}
          onPress={() => void exportExcel()}
        >
          {reportT.excel}
        </Button>
        <Button mode="contained" loading={isFetching} disabled={isFetching} onPress={filter}>
          {movementT.filter}
        </Button>
      </View>

      {hasRows ? (
        <ReportViewToggle
          value={showPdf ? 'pdf' : 'screen'}
          onChange={(view) => setShowPdf(view === 'pdf')}
        />
      ) : null}

      {isFetching ? <Loading /> : null}
      {!isFetching && movementsQuery.isError ? (
        <ErrorState error={movementsQuery.error} onRetry={() => void movementsQuery.refetch()} />
      ) : null}

      {hasRows && data ? (
        <ItemMovementOnScreen
          movementsData={data}
          financePersonnel={financePersonnel}
          baseCurrency={baseCurrency}
        />
      ) : null}

      {pdfHtml && data ? (
        <DocumentViewer
          title={format(t.title, { name: productName })}
          fileName={`${productName} Movement Report ${readableDate(data.filters?.from)}-${readableDate(
            data.filters?.to
          )}`}
          html={pdfHtml}
          printSize={PRINT_SIZES.a4Landscape}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </ReportDialog>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
});
