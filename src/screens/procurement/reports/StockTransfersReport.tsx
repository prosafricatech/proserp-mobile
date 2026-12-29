import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  Avatar,
  Button,
  Chip,
  Portal,
  ProgressBar,
  SegmentedButtons,
  Snackbar,
  Switch,
  Text,
} from 'react-native-paper';
import {
  procurementReportsApi,
  type StockTransfersFilters,
} from '../../../api/modules/procurement/reports/services';
import { useAuth } from '../../../auth/AuthProvider';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { SelectInput } from '../../../components/form/SelectField';
import { indentedStoreName, storeTreeOptions } from '../../../components/form/storeTree';
import FrozenColumnsReportGrid, {
  type GridCell,
  type GridColumn,
  type GridGroup,
  type GridRow,
} from '../../../components/reports/FrozenColumnsReportGrid';
import { dictionary, format } from '../../../i18n';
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
  formatTransferAmount,
  formatTransferQuantity,
  stockTransfersHtml,
} from './stockTransfersHtml';

const dict = dictionary.procurement.reports.procurementReports.stockTransfers;

// Two columns per store: beyond this the PDF is too wide to read, use Excel.
const MAX_PDF_STORES = 6;

type ReportStore = { id: number; name: string } | null;
type Side = 'source' | 'destination';

// Port of live-repo procurement/reports/StockTransfersReport.jsx. Without `store` this covers
// every store; with a store (the store profile's reports) it is what that store sent out, or
// what it received, as chosen under Direction.
export function StockTransfersReport({ store = null }: { store?: ReportStore }) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser } = useAuth();
  const organization = authOrganization?.organization;
  const userCostCenters = useUserCostCenters();
  const categories = useProductCategoryOptions();
  const storesQuery = useStoreOptions(!store);

  // ===== Filters =====
  // The filters fold away once a report is showing, to leave the height to the results.
  const [filtersOpen, setFiltersOpen] = useState(true);
  // Empty means every cost center the user can see, including stock with none assigned.
  const [sourceCostCenters, setSourceCostCenters] = useState<CostCenterOption[]>([]);
  const [destinationCostCenters, setDestinationCostCenters] = useState<CostCenterOption[]>([]);
  const [columnsBy, setColumnsBy] = useState<'destination' | 'source'>('destination');
  const [sourceStoreIds, setSourceStoreIds] = useState<number[]>([]);
  const [destinationStoreIds, setDestinationStoreIds] = useState<number[]>([]);
  const [direction, setDirection] = useState<'sent' | 'received'>('sent');
  const [type, setType] = useState<'all' | 'Internal' | 'External'>('all');
  // Off by default: a main store means that store, its sub stores are opted in per side.
  const [includeSourceChildren, setIncludeSourceChildren] = useState(false);
  const [includeDestinationChildren, setIncludeDestinationChildren] = useState(false);
  const [categoryIds, setCategoryIds] = useState<number[]>([]);
  const recordingStart = organization?.recording_start_date ?? null;
  const [from, setFrom] = useState(() => {
    const monthStart = dayjs().startOf('month');
    return (
      recordingStart && monthStart.isBefore(dayjs(recordingStart))
        ? dayjs(recordingStart)
        : monthStart
    ).toISOString();
  });
  const [to, setTo] = useState(() => dayjs().toISOString());

  const buildFilters = (): StockTransfersFilters => ({
    source_cost_center_ids: sourceCostCenters.map((cc) => Number(cc.id)),
    destination_cost_center_ids: destinationCostCenters.map((cc) => Number(cc.id)),
    columns_by: columnsBy,
    source_store_ids: store ? (direction === 'sent' ? [store.id] : undefined) : sourceStoreIds,
    destination_store_ids: store
      ? direction === 'received'
        ? [store.id]
        : undefined
      : destinationStoreIds,
    type: type === 'all' ? undefined : type,
    include_source_children: store && direction === 'received' ? false : includeSourceChildren,
    include_destination_children:
      store && direction === 'sent' ? false : includeDestinationChildren,
    product_category_ids: categoryIds.length > 0 ? categoryIds : undefined,
    from,
    to,
  });

  // ===== Report query =====
  const [applied, setApplied] = useState<StockTransfersFilters | null>(null);
  const reportQuery = useQuery({
    queryKey: ['procurement', organization?.id, 'reports', 'stockTransfers', applied],
    queryFn: () => procurementReportsApi.stockTransfers(applied as StockTransfersFilters),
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
    setFiltersOpen(false);
  };
  // Web folds the filters only after a report loads; a failed run leaves them open.
  const showFilters = filtersOpen || !report || reportQuery.isError;

  // ===== Excel (built by the backend) =====
  const [downloading, setDownloading] = useState(false);
  const [notice, setNotice] = useState('');
  const downloadExcel = async () => {
    setDownloading(true);
    try {
      const data = await procurementReportsApi.stockTransfersExcel(buildFilters());
      await shareExcel(
        data,
        `${dict.title} ${readableDate(from, true)} - ${readableDate(to, true)}.xlsx`
      );
    } catch {
      setNotice(dict.excelError);
    } finally {
      setDownloading(false);
    }
  };

  // ===== PDF =====
  const pdfAvailable = (report?.stores?.length ?? 0) <= MAX_PDF_STORES;
  const html = useMemo(
    () =>
      showPdf && report && organization
        ? stockTransfersHtml({
            report,
            organization,
            accessibleCostCenters: userCostCenters,
            userName: authUser?.user?.name ?? '',
          })
        : null,
    [showPdf, report, organization, userCostCenters, authUser?.user?.name]
  );

  // ===== On-screen table =====
  const grid = useMemo(() => {
    if (!report) return null;
    const withValues = !!report.with_values;
    const frozen: GridColumn[] = [
      { key: 'sn', label: dict.sn, width: 40 },
      { key: 'product', label: dict.product, width: 140 },
    ];
    const pairs = [...report.stores, { id: 'total', name: dict.total }];
    const columns: GridColumn[] = [
      { key: 'unit', label: dict.unit, width: 56 },
      ...pairs.flatMap((column) => [
        { key: `${column.id}-sent`, label: dict.sent, width: 90, align: 'right' as const },
        { key: `${column.id}-received`, label: dict.received, width: 90, align: 'right' as const },
      ]),
      ...(withValues
        ? [
            { key: 'value', label: dict.value, width: 120, align: 'right' as const },
            {
              key: 'valueReceived',
              label: dict.valueReceived,
              width: 120,
              align: 'right' as const,
            },
          ]
        : []),
    ];
    const groups: GridGroup[] = [
      { key: 'unit', label: '', span: 1 },
      ...pairs.map((column) => ({ key: String(column.id), label: column.name, span: 2 })),
      ...(withValues ? [{ key: 'values', label: '', span: 2 }] : []),
    ];
    const disabled = `${palette.textSecondary}99`;
    const rows: GridRow[] = report.products.map((product, index) => ({
      key: String(product.id),
      frozen: [String(index + 1), product.name],
      cells: [
        product.unit ?? '',
        ...report.stores.flatMap((column): GridCell[] => {
          const sent = product.store_sent[column.id] ?? 0;
          const received = product.store_received[column.id] ?? 0;
          return [
            { text: formatTransferQuantity(sent), color: sent === 0 ? disabled : undefined },
            {
              text: formatTransferQuantity(received),
              color: received < sent ? palette.warning : sent === 0 ? disabled : undefined,
              bold: received < sent,
            },
          ];
        }),
        { text: formatTransferQuantity(product.total_sent), bold: true },
        {
          text: formatTransferQuantity(product.total_received),
          bold: true,
          color: product.total_pending > 0 ? palette.warning : undefined,
        },
        ...(withValues
          ? [
              formatTransferAmount(product.total_value),
              formatTransferAmount(product.total_received_value),
            ]
          : []),
      ],
    }));
    const footer = withValues
      ? {
          frozen: ['', dict.total],
          cells: [
            ...columns.slice(0, -2).map(() => ''),
            formatTransferAmount(report.total_value),
            formatTransferAmount(report.total_received_value),
          ],
        }
      : undefined;
    return { frozen, columns, groups, rows, footer };
  }, [report, palette]);

  const typeOptions = [
    { value: 'all', label: dict.allTypes },
    { value: 'Internal', label: dict.internal },
    { value: 'External', label: dict.external },
  ];
  const typeLabel = typeOptions.find((option) => option.value === type)?.label;
  // Web StoreSelector with allowSubStores: every store followed by its sub-stores (indented
  // here), without duplicates.
  const storeOptions = storeTreeOptions(storesQuery.data, {
    dropMissingIds: true,
    skipDroppedSubtrees: true,
  }).map((store) => ({ id: store.id, label: indentedStoreName(store, '  ') }));
  const today = dayjs().toISOString();

  const sides: {
    key: Side;
    title: string;
    isStoreSide: boolean;
    selectorLabel: string;
    storeIds: number[];
    onStores: (ids: number[]) => void;
    withChildren: boolean;
    setWithChildren: (value: boolean) => void;
    costCenterLabel: string;
    costCenters: CostCenterOption[];
    onCostCenters: (value: CostCenterOption[]) => void;
  }[] = [
    {
      key: 'source',
      title: dict.fromCard,
      isStoreSide: !!store && direction === 'sent',
      selectorLabel: dict.fromStores,
      storeIds: sourceStoreIds,
      onStores: setSourceStoreIds,
      withChildren: includeSourceChildren,
      setWithChildren: setIncludeSourceChildren,
      costCenterLabel: dict.sourceCostCenters,
      costCenters: sourceCostCenters,
      onCostCenters: setSourceCostCenters,
    },
    {
      key: 'destination',
      title: dict.toCard,
      isStoreSide: !!store && direction === 'received',
      selectorLabel: dict.toStores,
      storeIds: destinationStoreIds,
      onStores: setDestinationStoreIds,
      withChildren: includeDestinationChildren,
      setWithChildren: setIncludeDestinationChildren,
      costCenterLabel: dict.destinationCostCenters,
      costCenters: destinationCostCenters,
      onCostCenters: setDestinationCostCenters,
    },
  ];

  const sideCard = (side: (typeof sides)[number]) => (
    <View
      key={side.key}
      style={[
        styles.card,
        {
          borderColor: palette.divider,
          borderTopColor: palette.primary,
          backgroundColor: palette.paper,
        },
      ]}
    >
      <Text style={[styles.overline, { color: palette.primary }]}>{side.title}</Text>
      {store && !side.isStoreSide ? (
        <Text style={{ color: palette.textSecondary }}>{dict.anyStore}</Text>
      ) : (
        <View>
          {store ? (
            <Chip mode="outlined" style={styles.storeChip}>
              {store.name}
            </Chip>
          ) : (
            <ReportMultiSelect
              label={side.selectorLabel}
              options={storeOptions}
              value={side.storeIds}
              onChange={side.onStores}
              loading={storesQuery.isLoading}
            />
          )}
          <View style={styles.switchRow}>
            <Switch value={side.withChildren} onValueChange={side.setWithChildren} />
            <Text style={{ color: palette.textPrimary }}>{dict.withSubstores}</Text>
          </View>
        </View>
      )}
      <CostCenterMultiSelect
        label={side.costCenterLabel}
        value={side.costCenters}
        onChange={side.onCostCenters}
      />
    </View>
  );

  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: palette.textPrimary }]}>
          {store ? `${dict.title} - ${store.name}` : dict.title}
        </Text>
        <Text style={[styles.note, { color: palette.textSecondary }]}>{dict.note}</Text>

        {!showFilters ? (
          <View style={[styles.summary, { borderColor: palette.divider }]}>
            <View style={styles.flex}>
              <Text style={[styles.caption, { color: palette.textSecondary }]}>{dict.filters}</Text>
              <Text numberOfLines={1} style={{ color: palette.textPrimary }}>
                {`${readableDate(from, true)} - ${readableDate(to, true)} · ${typeLabel}`}
              </Text>
            </View>
            <Button compact icon="tune" onPress={() => setFiltersOpen(true)}>
              {dict.editFilters}
            </Button>
          </View>
        ) : (
          <View style={styles.filters}>
            {store ? (
              <SegmentedButtons
                value={direction}
                onValueChange={(value) => setDirection(value as 'sent' | 'received')}
                buttons={[
                  { value: 'sent', label: dict.sentFromStore },
                  { value: 'received', label: dict.receivedIntoStore },
                ]}
              />
            ) : null}
            {sideCard(sides[0])}
            <View style={styles.arrow}>
              <Avatar.Icon size={32} icon="arrow-down" />
            </View>
            {sideCard(sides[1])}
            <View
              style={[
                styles.panel,
                { borderColor: palette.divider, backgroundColor: palette.paper },
              ]}
            >
              <DateTimeInput
                label={dict.from}
                value={from}
                onChange={(value) => value && setFrom(value)}
                minDate={recordingStart}
                maxDate={today}
              />
              <DateTimeInput
                label={dict.to}
                value={to}
                onChange={(value) => value && setTo(value)}
                minDate={recordingStart}
                maxDate={today}
              />
              <SelectInput
                label={dict.type}
                options={typeOptions}
                value={type}
                onChange={(option) => setType(option.value as 'all' | 'Internal' | 'External')}
              />
              <SelectInput
                label={dict.columns}
                options={[
                  { value: 'destination', label: dict.destinationStores },
                  { value: 'source', label: dict.sourceStores },
                ]}
                value={columnsBy}
                onChange={(option) => setColumnsBy(option.value as 'destination' | 'source')}
              />
              <ReportMultiSelect
                label={dict.productCategories}
                options={categories.options}
                value={categoryIds}
                onChange={setCategoryIds}
                loading={categories.isLoading}
              />
            </View>
          </View>
        )}

        {hasProducts && !pdfAvailable ? (
          <Text style={[styles.caption, { color: palette.textSecondary }]}>
            {format(dict.pdfTooWide, { max: MAX_PDF_STORES })}
          </Text>
        ) : null}
        <ReportActions
          actionLabel={dict.filter}
          loading={reportQuery.isFetching}
          onAction={onFilter}
          onExcel={hasProducts ? () => void downloadExcel() : undefined}
          exportingExcel={downloading}
          onPdf={hasProducts && pdfAvailable ? () => setShowPdf(true) : undefined}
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
              groups={grid.groups}
              rows={grid.rows}
              footer={grid.footer}
            />
          </View>
        ) : null}
      </ScrollView>

      {showPdf && hasProducts && pdfAvailable && report ? (
        <DocumentViewer
          title={dict.title}
          fileName={`${dict.title} ${readableDate(report.filters.from, true)} - ${readableDate(report.filters.to, true)}`}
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

export default StockTransfersReport;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 16, gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center' },
  note: { fontSize: 13, textAlign: 'center' },
  caption: { fontSize: 12 },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  filters: { gap: 12 },
  card: { borderWidth: 1, borderTopWidth: 3, borderRadius: 8, padding: 12, gap: 8 },
  panel: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 8 },
  overline: {
    fontFamily: fonts.bold,
    fontSize: 12,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  storeChip: { alignSelf: 'flex-start' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  arrow: { alignItems: 'center' },
  progress: { marginTop: 8 },
  center: { textAlign: 'center', marginTop: 16 },
  table: { marginTop: 16 },
});
