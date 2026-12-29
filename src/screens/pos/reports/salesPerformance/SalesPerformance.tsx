import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon, Portal, ProgressBar, Snackbar, Switch, Text, TextInput } from 'react-native-paper';
import type { UserOutlet } from '../../../../api/modules/pos/counter/types';
import { posReportsApi } from '../../../../api/modules/pos/reports/services';
import type {
  SalesPerformanceGroupBy,
  SalesPerformanceOrderBy,
  SalesPerformanceRow,
} from '../../../../api/modules/pos/reports/types';
import { useAuth } from '../../../../auth/AuthProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { SelectInput } from '../../../../components/form/SelectField';
import { MODULES } from '../../../../constants/modules';
import { dictionary, format } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { OutletSelector } from '../../outlet/OutletSelector';
import { fixed2, quantityWithUnit } from '../shared/amounts';
import MultiSelect from '../../../../components/form/MultiSelect';
import { LANDSCAPE_PRINT_SIZE } from '../shared/posReportHtml';
import ReportActions from '../../../../components/common/ReportActions';
import ReportModal from '../shared/ReportModal';
import { useSalesPeople, useStakeholderOptions } from '../shared/reportOptions';
import { salesPerformanceHtml } from './salesPerformanceHtml';

const form = dictionary.pos.forms.reports.salesPerformance;
const labels = form.labels;
const extra = dictionary.posExtra.reports.salesPerformance;

const GROUP_BY_OPTIONS = [
  { value: 'customer', label: labels.customer },
  { value: 'sales_person', label: labels.salesPerson },
];
const ORDER_BY_OPTIONS = [
  { value: 'amount_ordered', label: labels.amountOrdered },
  { value: 'amount_collected', label: labels.amountCollected },
];

// Web fuelVoucherNote: "incl. 2 fuel vouchers (1,000.00)".
const fuelVoucherNote = (row: SalesPerformanceRow) =>
  row.fuel_voucher_count
    ? format(row.fuel_voucher_count === 1 ? extra.fuelVoucherNoteOne : extra.fuelVoucherNoteOther, {
        count: row.fuel_voucher_count,
        amount: fixed2(row.fuel_voucher_amount || 0),
      })
    : null;

// Port of live-repo pos/reports/salesPerformance/SalesPerformance.tsx: customers or sales people
// ranked by what they ordered or paid, with the products behind each figure.
export default function SalesPerformance({
  onClose,
  // WEB-QUIRK: the POS reports page renders this report outside CurrencySelectProvider, so web
  // has no base currency here and hides the "Amounts in base currency" lines.
  baseCurrencyCode = '',
}: {
  onClose: () => void;
  baseCurrencyCode?: string;
}) {
  const { palette } = useAppTheme();
  const { authUser, authOrganization, organizationHasSubscribed } = useAuth();
  const organization = authOrganization?.organization;
  const stakeholders = useStakeholderOptions();
  const salesPeople = useSalesPeople();

  // ===== Filters =====
  const [from, setFrom] = useState(() => dayjs().startOf('month').toISOString());
  const [to, setTo] = useState(() => dayjs().endOf('day').toISOString());
  const [groupBy, setGroupBy] = useState<SalesPerformanceGroupBy>('customer');
  const [orderBy, setOrderBy] = useState<SalesPerformanceOrderBy>('amount_ordered');
  const [limit, setLimit] = useState(10);
  const [selectedOutlet, setSelectedOutlet] = useState<UserOutlet | null>(null);
  const [stakeholderIds, setStakeholderIds] = useState<number[]>([]);
  const [selectedSalesPeople, setSelectedSalesPeople] = useState<string[]>([]);
  // Fuel vouchers are credit fuel sales to customers: offered to Fuel Station organizations, for
  // the customer view only (a voucher has no sales person).
  const [includeFuelVouchers, setIncludeFuelVouchers] = useState(true);
  const canIncludeFuelVouchers =
    organizationHasSubscribed(MODULES.FUEL_STATION) && groupBy === 'customer';

  // ===== Report (web useMutation: earlier rows stay when a new request fails) =====
  const [rows, setRows] = useState<SalesPerformanceRow[] | null>(null);
  const [fuelVouchersIncluded, setFuelVouchersIncluded] = useState(false);
  const [expandedKeys, setExpandedKeys] = useState<Set<string | number>>(() => new Set());
  const [showPdf, setShowPdf] = useState(false);
  const [notice, setNotice] = useState('');

  const generateReport = useMutation({
    mutationFn: posReportsApi.salesPerformance,
    onSuccess: (data) => {
      setRows(data?.data || []);
      setFuelVouchersIncluded(!!data?.includes_fuel_vouchers);
      setExpandedKeys(new Set());
      setShowPdf(false);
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
      from,
      to,
      group_by: groupBy,
      include_fuel_vouchers: canIncludeFuelVouchers ? (includeFuelVouchers ? 1 : 0) : undefined,
      order_by: orderBy,
      limit: limit || undefined,
      sales_outlet_id:
        selectedOutlet?.id && selectedOutlet.id !== 'all' ? selectedOutlet.id : undefined,
      stakeholder_ids: stakeholderIds.length ? stakeholderIds : undefined,
      sales_people: selectedSalesPeople.length ? selectedSalesPeople : undefined,
    });
  };

  const toggleExpanded = (key: string | number) =>
    setExpandedKeys((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  // ===== Excel (built on the device) and PDF =====
  // WEB-QUIRK: the exports, like the label column, use the Group By and dates now in the
  // filters, even when they changed after Generate.
  const [exporting, setExporting] = useState(false);
  const exportExcel = async () => {
    if (!rows) return;
    setExporting(true);
    try {
      // exceljs is large: load the exporter only when it is needed.
      const { exportSalesPerformanceExcel } =
        await import('../../../../lib/excel/exporters/posSalesPerformance');
      const buffer = await exportSalesPerformanceExcel({
        organization,
        rows,
        groupBy,
        includesFuelVouchers: fuelVouchersIncluded,
        from,
        to,
        baseCurrencyCode,
        printedBy: authUser?.user?.name,
      });
      await shareExcel(buffer, 'sales-performance.xlsx');
    } catch {
      setNotice(form.messages.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  const html = useMemo(
    () =>
      showPdf && rows && rows.length > 0 && organization
        ? salesPerformanceHtml({
            organization,
            rows,
            groupBy,
            includesFuelVouchers: fuelVouchersIncluded,
            from,
            to,
            baseCurrencyCode,
          })
        : null,
    [showPdf, rows, organization, groupBy, fuelVouchersIncluded, from, to, baseCurrencyCode]
  );

  const figure = (label: string, value: string | number, bold = false) => (
    <View style={styles.figure}>
      <Text style={[styles.caption, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[{ color: palette.textPrimary }, bold ? styles.bold : null]}>{value}</Text>
    </View>
  );

  return (
    <ReportModal closeLabel={labels.close} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: palette.textPrimary }]}>{form.title}</Text>
        {baseCurrencyCode ? (
          <Text style={[styles.centerCaption, { color: palette.textSecondary }]}>
            {format(dictionary.pos.reports.salesPerformance.amountsInBase, {
              currency: baseCurrencyCode,
            })}
          </Text>
        ) : null}

        <DateTimeInput
          label={labels.from}
          value={from}
          onChange={(value) => setFrom(value ?? '')}
        />
        <DateTimeInput label={labels.to} value={to} onChange={(value) => setTo(value ?? '')} />
        <SelectInput
          label={labels.groupBy}
          options={GROUP_BY_OPTIONS}
          value={groupBy}
          onChange={(option) => setGroupBy(option.value as SalesPerformanceGroupBy)}
        />
        <SelectInput
          label={labels.rankBy}
          options={ORDER_BY_OPTIONS}
          value={orderBy}
          onChange={(option) => setOrderBy(option.value as SalesPerformanceOrderBy)}
        />
        <TextInput
          mode="outlined"
          label={labels.topN}
          keyboardType="number-pad"
          value={String(limit)}
          onChangeText={(text) => setLimit(parseInt(text, 10) || 0)}
          style={{ backgroundColor: palette.paper }}
        />
        <OutletSelector
          onChange={(value) => setSelectedOutlet(Array.isArray(value) ? (value[0] ?? null) : value)}
        />
        <MultiSelect
          label={labels.clientsAll}
          options={stakeholders.options}
          value={stakeholderIds}
          loading={stakeholders.isLoading}
          onChange={setStakeholderIds}
        />
        <MultiSelect
          label={labels.salesPeopleAll}
          options={salesPeople.options}
          value={selectedSalesPeople}
          loading={salesPeople.isLoading}
          onChange={setSelectedSalesPeople}
        />
        {canIncludeFuelVouchers ? (
          <View style={styles.switchRow}>
            <Text style={[styles.flex, { color: palette.textPrimary }]}>
              {extra.includeFuelVouchers}
            </Text>
            <Switch
              value={includeFuelVouchers}
              onValueChange={setIncludeFuelVouchers}
              accessibilityLabel={extra.includeFuelVouchers}
            />
          </View>
        ) : null}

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
            <Text style={[styles.empty, { color: palette.textSecondary }]}>
              {form.messages.noSales}
            </Text>
          ) : (
            <View style={styles.cards}>
              {rows.map((row, index) => {
                const isExpanded = expandedKeys.has(row.key);
                const hasProducts = (row.products || []).length > 0;
                const note = fuelVoucherNote(row);
                return (
                  <View
                    key={row.key}
                    style={[
                      styles.card,
                      { borderColor: palette.divider, backgroundColor: palette.paper },
                    ]}
                  >
                    <View style={styles.cardHeader}>
                      <View style={styles.flex}>
                        <Text style={[styles.rowLabel, { color: palette.textPrimary }]}>
                          {`${index + 1}. ${row.label}`}
                        </Text>
                        {note ? (
                          <Text style={[styles.caption, { color: palette.textSecondary }]}>
                            {note}
                          </Text>
                        ) : null}
                      </View>
                      {hasProducts ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ expanded: isExpanded }}
                          accessibilityLabel={format(labels.productsSoldBy, { name: row.label })}
                          hitSlop={8}
                          onPress={() => toggleExpanded(row.key)}
                        >
                          <Icon
                            source={isExpanded ? 'chevron-up' : 'chevron-down'}
                            size={22}
                            color={palette.textSecondary}
                          />
                        </Pressable>
                      ) : null}
                    </View>
                    <View style={styles.figures}>
                      {figure(labels.transactions, row.transaction_count)}
                      {figure(labels.amountOrdered, fixed2(row.amount_ordered))}
                      {figure(labels.amountCollected, fixed2(row.amount_collected))}
                    </View>
                    {hasProducts && isExpanded ? (
                      <View style={styles.products}>
                        <Text style={[styles.caption, { color: palette.textSecondary }]}>
                          {labels.productsSold}
                        </Text>
                        {row.products.map((product) => (
                          <View
                            key={product.product_id}
                            style={[
                              styles.product,
                              { backgroundColor: `${palette.textPrimary}0A` },
                            ]}
                          >
                            <Text style={[styles.productName, { color: palette.textPrimary }]}>
                              {product.product_name}
                            </Text>
                            <View style={styles.figures}>
                              {figure(
                                labels.quantity,
                                quantityWithUnit(product.quantity, product.unit_symbol)
                              )}
                              {figure(labels.amountOrdered, fixed2(product.amount_ordered))}
                              {figure(labels.amountDispatched, fixed2(product.amount_dispatched))}
                            </View>
                          </View>
                        ))}
                      </View>
                    ) : null}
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
                  {figure(
                    labels.transactions,
                    rows.reduce((sum, row) => sum + (row.transaction_count || 0), 0),
                    true
                  )}
                  {figure(
                    labels.amountOrdered,
                    fixed2(rows.reduce((sum, row) => sum + (row.amount_ordered || 0), 0)),
                    true
                  )}
                  {figure(
                    labels.amountCollected,
                    fixed2(rows.reduce((sum, row) => sum + (row.amount_collected || 0), 0)),
                    true
                  )}
                </View>
              </View>
            </View>
          )
        ) : null}

        {rows && rows.length > 0 && fuelVouchersIncluded ? (
          <Text style={[styles.caption, { color: palette.textSecondary }]}>
            {extra.fuelVoucherReportNote}
          </Text>
        ) : null}
      </ScrollView>

      {showPdf && rows && rows.length > 0 ? (
        <DocumentViewer
          title={form.title}
          fileName="Sales Performance"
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
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  progress: { marginTop: 8 },
  empty: { textAlign: 'center', marginTop: 16 },
  cards: { gap: 8, marginTop: 8 },
  card: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 8 },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  rowLabel: { fontFamily: fonts.semiBold },
  caption: { fontSize: 12 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 4 },
  figure: { width: '33.33%', paddingRight: 6 },
  bold: { fontFamily: fonts.bold },
  products: { gap: 6 },
  product: { borderRadius: 4, padding: 8, gap: 4 },
  productName: { fontFamily: fonts.medium },
});
