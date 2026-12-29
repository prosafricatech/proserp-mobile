import { useMutation } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Portal, ProgressBar, Snackbar, Switch, Text, TextInput } from 'react-native-paper';
import { posReportsApi } from '../../../../api/modules/pos/reports/services';
import type { DebtorsDailyBalancesReport } from '../../../../api/modules/pos/reports/types';
import { useAuth } from '../../../../auth/AuthProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import type { CostCenterOption } from '../../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { SelectInput } from '../../../../components/form/SelectField';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { negligibleFixed2 } from '../shared/amounts';
import { LANDSCAPE_PRINT_SIZE } from '../shared/posReportHtml';
import ReportActions from '../../../../components/common/ReportActions';
import ReportModal from '../shared/ReportModal';
import ReportNotice from '../shared/ReportNotice';
import { changeOf, debtorsDailyBalancesHtml } from './debtorsDailyBalancesHtml';

const t = dictionary.posExtra.reports.debtorsDailyBalances;

const DAY_OPTIONS = [3, 5, 7, 10, 14, 21, 31].map((d) => ({ value: String(d), label: String(d) }));

const NAME_WIDTH = 150;
const DAY_WIDTH = 104;
const ROW_HEIGHT = 44;

// Port of live-repo pos/reports/debtorsDailyBalances/DebtorsDailyBalances.tsx: what each
// customer with sales from the user's outlets owed at the end of each of the last few days.
export default function DebtorsDailyBalances({ onClose }: { onClose: () => void }) {
  const { palette } = useAppTheme();
  const { authUser, authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  // Web reads the base currency from CurrencySelectProvider.
  const baseCurrencyCode: string = authOrganization?.base_currency?.code || '';

  // ===== Filters =====
  const [asAt, setAsAt] = useState(() => dayjs().toISOString());
  const [days, setDays] = useState(7);
  const [salesOnly, setSalesOnly] = useState(true);
  const [keyword, setKeyword] = useState('');

  // ===== Report (web useMutation: the last report stays when a new request fails) =====
  const [report, setReport] = useState<DebtorsDailyBalancesReport | null>(null);
  const [showPdf, setShowPdf] = useState(false);
  const [notice, setNotice] = useState('');
  const generate = useMutation({
    mutationFn: posReportsApi.debtorsDailyBalances,
    onSuccess: (data) => {
      setReport(data);
      setShowPdf(false);
    },
    onError: (error: any) => setNotice(error?.response?.data?.message || t.generateFailed),
  });

  const handleGenerate = () => {
    if (!asAt) return;
    generate.mutate({
      as_at: dayjs(asAt).format('YYYY-MM-DD'),
      days,
      sales_only: salesOnly ? 1 : 0,
      cost_center_ids: checkOrganizationPermission(PERMISSIONS.COST_CENTERS_ALL)
        ? 'all'
        : ((authOrganization?.costCenters as CostCenterOption[] | undefined) || []).map(
            (cc) => cc.id
          ),
    });
  };

  const hasCredit = !!report?.totals_credit?.some((v) => Math.abs(v) > 0.05);
  const visibleRows = useMemo(
    () =>
      (report?.rows || []).filter((row) =>
        row.name.toLowerCase().includes(keyword.trim().toLowerCase())
      ),
    [report, keyword]
  );

  // ===== Excel (built on the device) and PDF: only the customers the search shows =====
  const [exporting, setExporting] = useState(false);
  const exportExcel = async () => {
    if (!report) return;
    setExporting(true);
    try {
      // exceljs is large: load the exporter only when it is needed.
      const { exportDebtorsDailyBalancesExcel } =
        await import('../../../../lib/excel/exporters/posDebtorsDailyBalances');
      const buffer = await exportDebtorsDailyBalancesExcel({
        organization,
        report: { ...report, rows: visibleRows },
        baseCurrencyCode,
        printedBy: authUser?.user?.name,
      });
      // WEB-QUIRK: the file name uses the As at date now in the filter.
      await shareExcel(buffer, `Debtors Daily Balances ${dayjs(asAt).format('YYYY-MM-DD')}.xlsx`);
    } catch {
      setNotice(t.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  const html = useMemo(
    () =>
      showPdf && report && report.rows.length > 0 && organization
        ? debtorsDailyBalancesHtml({
            organization,
            report: { ...report, rows: visibleRows },
            baseCurrencyCode,
            printedBy: authUser?.user?.name,
          })
        : null,
    [showPdf, report, visibleRows, organization, baseCurrencyCode, authUser?.user?.name]
  );

  // ===== On-screen grid (web table with a sticky header) =====
  const changeColor = (value: number) =>
    value > 0 ? palette.error : value < 0 ? palette.success : palette.textSecondary;
  const dayLabel = (index: number, date: string) =>
    index === 0 ? t.latest : index === 1 ? t.previousDay : dayjs(date).format('DD MMM');
  const suffix = keyword ? t.allCustomersSuffix : '';

  type GridRow = { key: string; name: string; values: number[]; bold?: boolean };
  const gridRows: GridRow[] = report
    ? [
        ...visibleRows.map((row) => ({
          key: String(row.stakeholder_id ?? row.name),
          name: row.name,
          values: row.balances,
        })),
        ...(hasCredit
          ? [
              {
                key: 'owed',
                name: `${t.totalOwed}${suffix}`,
                values: report.totals_owed || [],
                bold: true,
              },
              { key: 'credit', name: t.customersInCredit, values: report.totals_credit || [] },
            ]
          : []),
        {
          key: 'net',
          name: `${hasCredit ? t.netTotal : t.total}${suffix}`,
          values: report.totals,
          bold: true,
        },
      ]
    : [];

  const cellStyle = (bold?: boolean) => [
    styles.number,
    { color: palette.textPrimary },
    bold ? styles.bold : null,
  ];

  return (
    <ReportModal closeLabel={t.close} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: palette.textPrimary }]}>{t.title}</Text>
        <Text style={[styles.caption, { color: palette.textSecondary }]}>
          {format(t.caption, { currency: baseCurrencyCode ? ` (${baseCurrencyCode})` : '' })}
        </Text>

        <DateTimeInput
          label={t.asAt}
          value={asAt}
          withTime={false}
          maxDate={dayjs().toISOString()}
          onChange={(value) => setAsAt(value ?? '')}
        />
        <SelectInput
          label={t.days}
          options={DAY_OPTIONS}
          value={String(days)}
          onChange={(option) => setDays(Number(option.value))}
        />
        <TextInput
          mode="outlined"
          label={t.searchCustomer}
          value={keyword}
          onChangeText={setKeyword}
          style={{ backgroundColor: palette.paper }}
        />
        <View style={styles.switchRow}>
          <Text style={[styles.flex, { color: palette.textPrimary }]}>{t.salesOnly}</Text>
          <Switch value={salesOnly} onValueChange={setSalesOnly} accessibilityLabel={t.salesOnly} />
        </View>

        <ReportActions
          actionLabel={t.generate}
          loading={generate.isPending}
          onAction={handleGenerate}
          onExcel={report && report.rows.length > 0 ? () => void exportExcel() : undefined}
          exportingExcel={exporting}
          onPdf={report && report.rows.length > 0 ? () => setShowPdf(true) : undefined}
        />

        {generate.isPending ? <ProgressBar indeterminate style={styles.progress} /> : null}

        {report && report.rows.length === 0 ? <ReportNotice message={t.noCustomers} /> : null}

        {report && report.rows.length > 0 ? (
          <View style={[styles.grid, { borderColor: palette.divider }]}>
            {/* Customer column, kept in place while the days scroll sideways. */}
            <View style={{ width: NAME_WIDTH }}>
              <View
                style={[
                  styles.headCell,
                  { borderColor: palette.divider, backgroundColor: palette.paper },
                ]}
              >
                <Text style={[styles.bold, { color: palette.textPrimary }]}>{t.customer}</Text>
              </View>
              {gridRows.map((row) => (
                <View key={row.key} style={[styles.cell, { borderColor: palette.divider }]}>
                  <Text
                    numberOfLines={2}
                    style={[{ color: palette.textPrimary }, row.bold ? styles.bold : null]}
                  >
                    {row.name}
                  </Text>
                </View>
              ))}
            </View>
            <ScrollView horizontal>
              <View>
                <View style={styles.flexRow}>
                  {report.days.map((day, i) => (
                    <View
                      key={day.date}
                      style={[
                        styles.headCell,
                        styles.dayCell,
                        { borderColor: palette.divider, backgroundColor: palette.paper },
                      ]}
                    >
                      <Text style={[styles.bold, styles.right, { color: palette.textPrimary }]}>
                        {dayLabel(i, day.date)}
                      </Text>
                      <Text style={[styles.small, styles.right, { color: palette.textSecondary }]}>
                        {dayjs(day.date).format('DD MMM YYYY')}
                      </Text>
                    </View>
                  ))}
                  <View
                    style={[
                      styles.headCell,
                      styles.dayCell,
                      { borderColor: palette.divider, backgroundColor: palette.paper },
                    ]}
                  >
                    <Text style={[styles.bold, styles.right, { color: palette.textPrimary }]}>
                      {t.change}
                    </Text>
                  </View>
                </View>
                {gridRows.map((row) => {
                  const change = changeOf(row.values);
                  return (
                    <View key={row.key} style={styles.flexRow}>
                      {row.values.map((value, i) => (
                        <View
                          key={i}
                          style={[styles.cell, styles.dayCell, { borderColor: palette.divider }]}
                        >
                          <Text style={cellStyle(row.bold)}>{negligibleFixed2(value)}</Text>
                        </View>
                      ))}
                      <View style={[styles.cell, styles.dayCell, { borderColor: palette.divider }]}>
                        <Text style={[cellStyle(row.bold), { color: changeColor(change) }]}>
                          {negligibleFixed2(change)}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        ) : null}
      </ScrollView>

      {showPdf && report && report.rows.length > 0 ? (
        <DocumentViewer
          title={t.title}
          fileName="Debtors Daily Balances"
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
  flexRow: { flexDirection: 'row' },
  content: { padding: 16, gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center' },
  caption: { fontSize: 12, textAlign: 'center', marginBottom: 4 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  progress: { marginTop: 8 },
  grid: { flexDirection: 'row', borderWidth: 1, borderRadius: 8, overflow: 'hidden', marginTop: 8 },
  headCell: {
    height: ROW_HEIGHT + 8,
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderBottomWidth: 1,
  },
  cell: {
    height: ROW_HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  dayCell: { width: DAY_WIDTH },
  number: { textAlign: 'right', fontVariant: ['tabular-nums'] },
  right: { textAlign: 'right' },
  bold: { fontFamily: fonts.bold },
  small: { fontSize: 11 },
});
