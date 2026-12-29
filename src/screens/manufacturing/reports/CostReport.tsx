// Port of live-repo production/reports/CostReport.tsx: the "Cost Report" tab of the hub. Its
// error, "No closed batches" when the period has none, or the four summary figures, the Cost
// Breakdown donut, Material Consumptions (open at first) and Ledger Expenses (closed), each a list
// of closed cards with the batches behind them, and the By-Products Offset table. Web explains
// every figure and column in hover tooltips; here each card and section has an info button with
// the same texts. The eye button opens the document (ProductionCostReportPdf as costReportHtml in
// DocumentViewer) with web's Excel export, built on the device (exporters/productionCostReport,
// loaded lazily).
//
// Web's CostReport also takes the output report's total and works out the difference from the net
// production cost (as does the hub's `reconciliation`), but shows neither, so mobile leaves both
// out.

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import type { ProductionCostReport } from '../../../api/modules/manufacturing/types';
import { useAuth } from '../../../auth/AuthProvider';
import InlineAlert from '../../../components/common/InlineAlert';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import ReportGrid, { type GridColumn } from '../../../components/reports/ReportGrid';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import CostBreakdownChart from './CostBreakdownChart';
import { costReportHtml } from './costReportHtml';
import { periodLabel, twoDecimals, type ReportColors } from './productionReportFormat';
import { PRINT_SIZE } from './productionReportHtml';
import {
  CountPill,
  DetailItem,
  DetailRow,
  HelpButton,
  ReportAccordion,
  SummaryCard,
  TitledCard,
  type HelpEntry,
} from './ReportParts';

const t = dictionary.manufacturing.reports;
const help = t.help;

type Material = ProductionCostReport['material_consumptions'][number];
type LedgerExpense = ProductionCostReport['ledger_expenses'][number];

type Props = {
  /** The last report generated; null until the first Generate. */
  report: ProductionCostReport | null;
  /** The failed Generate's message (web costError). */
  error: string;
  colors: ReportColors;
};

export default function CostReport({ report, error, colors }: Props) {
  // Deviation: web keeps a failed cost report's message to itself (CostReport renders nothing
  // for its error); mobile shows it, as the output report does.
  if (error) return <InlineAlert severity="error">{error}</InlineAlert>;
  if (!report) return null;
  if (!report.summary?.total_batches) {
    return <InlineAlert severity="info">{t.noClosedBatches}</InlineAlert>;
  }
  return <CostReportView report={report} colors={colors} />;
}

function CostReportView({
  report,
  colors,
}: {
  report: ProductionCostReport;
  colors: ReportColors;
}) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser } = useAuth();
  const organization = authOrganization?.organization;
  const userName = authUser?.user?.name;

  const [materialOpen, setMaterialOpen] = useState(true);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const summary = report.summary;
  const materials = report.material_consumptions ?? [];
  const ledgers = report.ledger_expenses ?? [];
  const byProducts = report.by_products ?? [];

  const productsCount = format(t.productsCount, { count: materials.length });
  const ledgersCount = format(t.ledgersCount, { count: ledgers.length });

  // ===== Help (web tooltips) =====
  const materialHelp: HelpEntry[] = [
    { text: help.materialConsumptions },
    { label: productsCount, text: dictionary.tooltips.numberOfMaterialProductsContributingCost },
    { label: t.product, text: help.materialProduct },
    { label: t.unit, text: help.materialUnit },
    { label: t.totalQty, text: help.materialTotalQty },
    { label: t.avgUnitCost, text: help.materialAvgUnitCost },
    { label: t.totalCost, text: help.materialTotalCost },
    { label: t.batch, text: help.materialBatch },
    { label: t.date, text: help.materialBatchDate },
    { label: t.qty, text: help.materialBatchQty },
    { label: t.unitCost, text: help.materialBatchUnitCost },
    { label: t.total, text: help.materialBatchTotal },
  ];
  const ledgerHelp: HelpEntry[] = [
    { text: help.ledgerExpenses },
    { label: ledgersCount, text: dictionary.tooltips.numberOfLedgerAccountsContributingCost },
    { label: t.ledger, text: help.ledgerName },
    { label: t.currency, text: help.ledgerCurrency },
    { label: t.totalAmount, text: help.ledgerTotal },
    { label: t.batch, text: help.ledgerBatch },
    { label: t.date, text: help.ledgerDate },
    { label: t.qty, text: help.ledgerQty },
    { label: t.rate, text: help.ledgerRate },
    { label: t.exchangeRate, text: help.ledgerExchangeRate },
    { label: t.total, text: help.ledgerBatchTotal },
    { label: t.remarks, text: help.ledgerRemarks },
  ];
  const byProductHelp: HelpEntry[] = [
    { text: help.byProductsOffset },
    { label: t.product, text: help.byProductProduct },
    { label: t.unit, text: help.byProductUnit },
    { label: t.totalQty, text: help.byProductTotalQty },
    { label: t.costReduction, text: help.byProductCostReduction },
  ];

  // ===== Excel (web: the preview dialog's Excel button) =====
  // The report on screen as a workbook, built on the device.
  const buildExcel = async () => {
    const { exportProductionCostReportExcel } =
      await import('../../../lib/excel/exporters/productionCostReport');
    return exportProductionCostReportExcel({
      report,
      organizationName: organization?.name ?? '',
      userName,
    });
  };

  const sectionHeader = (title: string, count: string) => (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>{title}</Text>
      <CountPill label={count} />
    </View>
  );

  return (
    <View style={styles.report}>
      <View style={styles.toolbar}>
        <IconButton
          icon="eye-outline"
          style={styles.previewButton}
          accessibilityLabel={dictionary.tooltips.previewCostReportPdf}
          onPress={() => setPreviewOpen(true)}
        />
      </View>

      {/* ===== Summary ===== */}
      <SummaryCard
        label={t.totalMaterialCost}
        value={twoDecimals(summary?.total_material_cost)}
        color={colors.header}
        help={help.totalMaterialCost}
      />
      <SummaryCard
        label={t.totalExpenseCost}
        value={twoDecimals(summary?.total_ledger_expense_cost)}
        color={colors.header}
        help={help.totalExpenseCost}
      />
      <SummaryCard
        label={t.byProductOffset}
        value={twoDecimals(summary?.total_by_product_offset)}
        color={palette.success}
        help={help.byProductOffset}
      />
      <SummaryCard
        label={t.netProductionCost}
        value={twoDecimals(summary?.net_production_cost)}
        color={colors.header}
        help={help.netProductionCost}
      />

      {/* ===== Cost Breakdown ===== */}
      <TitledCard
        title={t.costBreakdown}
        titleColor={colors.header}
        help={[{ text: help.costBreakdown }]}
      >
        <CostBreakdownChart summary={summary} />
      </TitledCard>

      {/* ===== Material Consumptions ===== */}
      <ReportAccordion
        expanded={materialOpen}
        onToggle={() => setMaterialOpen((open) => !open)}
        header={sectionHeader(t.materialConsumptions, productsCount)}
        aside={<HelpButton title={t.materialConsumptions} entries={materialHelp} />}
      >
        {materials.length ? (
          materials.map((item, index) => (
            <MaterialCard key={`${item.product?.id ?? index}-${index}`} item={item} />
          ))
        ) : (
          <InlineAlert severity="info">{t.noMaterialConsumptions}</InlineAlert>
        )}
      </ReportAccordion>

      {/* ===== Ledger Expenses ===== */}
      <ReportAccordion
        expanded={ledgerOpen}
        onToggle={() => setLedgerOpen((open) => !open)}
        header={sectionHeader(t.ledgerExpenses, ledgersCount)}
        aside={<HelpButton title={t.ledgerExpenses} entries={ledgerHelp} />}
      >
        {ledgers.length ? (
          ledgers.map((item, index) => (
            <LedgerCard key={`${item.ledger?.id ?? index}-${index}`} item={item} />
          ))
        ) : (
          <InlineAlert severity="info">{t.noLedgerExpenses}</InlineAlert>
        )}
      </ReportAccordion>

      {/* ===== By-Products Offset ===== */}
      <TitledCard title={t.byProductsOffset} titleColor={colors.header} help={byProductHelp}>
        {byProducts.length ? (
          <ReportGrid
            columns={[
              { label: t.product, width: 170 },
              { label: t.unit, width: 80 },
              { label: t.totalQty, width: 120, align: 'right' },
              { label: t.costReduction, width: 140, align: 'right' },
            ]}
            rows={byProducts.map((item, index) => ({
              key: `${item.product?.id ?? index}-${index}`,
              cells: [
                item.product?.name ?? '',
                item.measurement_unit?.symbol ?? '',
                twoDecimals(item.total_quantity),
                twoDecimals(item.total_market_value),
              ],
            }))}
            headerColor={palette.background}
            headerTextColor={palette.textPrimary}
          />
        ) : (
          <InlineAlert severity="info">{t.noByProductsOffset}</InlineAlert>
        )}
      </TitledCard>

      {previewOpen && organization ? (
        <DocumentViewer
          title={t.productionCostReport}
          fileName="production-cost-report"
          excelFileName={`production-cost-report_${periodLabel(report.period, ' – ')}`}
          html={costReportHtml({ report, organization, userName })}
          printSize={PRINT_SIZE}
          excel={buildExcel}
          onDismiss={() => setPreviewOpen(false)}
        />
      ) : null}
    </View>
  );
}

/** Web MaterialItemAccordion: a material's totals; open, the batches that consumed it. */
function MaterialCard({ item }: { item: Material }) {
  const { palette } = useAppTheme();
  const [expanded, setExpanded] = useState(false);

  return (
    <ReportAccordion
      nested
      expanded={expanded}
      onToggle={() => setExpanded((open) => !open)}
      header={
        <>
          <Text style={[styles.itemName, { color: palette.textPrimary }]}>
            {item.product?.name}
          </Text>
          <DetailRow>
            <DetailItem label={t.unit} value={item.measurement_unit?.symbol ?? ''} />
            <DetailItem label={t.totalQty} value={twoDecimals(item.total_quantity)} align="right" />
          </DetailRow>
          <DetailRow>
            <DetailItem label={t.avgUnitCost} value={twoDecimals(item.average_unit_cost)} />
            <DetailItem label={t.totalCost} value={twoDecimals(item.total_cost)} align="right" />
          </DetailRow>
        </>
      }
    >
      <ReportGrid
        columns={[
          { label: t.batch, width: 130 },
          { label: t.date, width: 150 },
          { label: t.qty, width: 100, align: 'right' },
          { label: t.unitCost, width: 110, align: 'right' },
          { label: t.total, width: 120, align: 'right' },
        ]}
        rows={(item.batches ?? []).map((batch, index) => ({
          key: `${item.product?.id}-${batch.batch_id}-${index}`,
          cells: [
            batch.batchNo,
            readableDate(batch.end_date, true),
            twoDecimals(batch.quantity),
            twoDecimals(batch.unit_cost),
            twoDecimals(batch.total_cost),
          ],
        }))}
        headerColor={palette.background}
        headerTextColor={palette.textPrimary}
      />
    </ReportAccordion>
  );
}

/**
 * Web LedgerItemAccordion: a ledger's total; open, the batches it was charged to. The exchange
 * rate column only shows when one of them was charged in another currency.
 */
function LedgerCard({ item }: { item: LedgerExpense }) {
  const { palette } = useAppTheme();
  const [expanded, setExpanded] = useState(false);

  const batches = item.batches ?? [];
  const showExchangeRate = batches.some((batch) => Number(batch.exchange_rate || 1) !== 1);
  const columns: GridColumn[] = [
    { label: t.batch, width: 130 },
    { label: t.date, width: 150 },
    { label: t.qty, width: 90, align: 'right' },
    { label: t.rate, width: 110, align: 'right' },
    ...(showExchangeRate
      ? [{ label: t.exchangeRate, width: 120, align: 'right' } satisfies GridColumn]
      : []),
    { label: t.total, width: 120, align: 'right' },
    { label: t.remarks, width: 180 },
  ];

  return (
    <ReportAccordion
      nested
      expanded={expanded}
      onToggle={() => setExpanded((open) => !open)}
      header={
        <>
          <Text style={[styles.itemName, { color: palette.textPrimary }]}>{item.ledger?.name}</Text>
          <DetailRow>
            <DetailItem label={t.currency} value={item.currency?.name ?? ''} />
            <DetailItem
              label={t.totalAmount}
              value={twoDecimals(item.total_amount)}
              align="right"
            />
          </DetailRow>
        </>
      }
    >
      <ReportGrid
        columns={columns}
        rows={batches.map((batch, index) => ({
          key: `${item.ledger?.id}-${batch.batch_id}-${batch.remarks ?? ''}-${index}`,
          cells: [
            batch.batchNo,
            readableDate(batch.end_date, true),
            twoDecimals(batch.quantity),
            twoDecimals(batch.rate),
            ...(showExchangeRate ? [twoDecimals(batch.exchange_rate)] : []),
            twoDecimals(batch.total),
            batch.remarks ?? '',
          ],
        }))}
        headerColor={palette.background}
        headerTextColor={palette.textPrimary}
      />
    </ReportAccordion>
  );
}

const styles = StyleSheet.create({
  report: { gap: 12 },
  toolbar: { flexDirection: 'row', justifyContent: 'flex-end' },
  // 44pt touch target.
  previewButton: { margin: 0, width: 44, height: 44 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  sectionTitle: { flex: 1, fontFamily: fonts.semiBold, fontSize: 15 },
  itemName: { fontFamily: fonts.semiBold },
});
