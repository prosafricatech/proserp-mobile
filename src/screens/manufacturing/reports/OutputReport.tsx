// Port of live-repo production/reports/OutputReport.tsx: the "Output Report" tab of the hub. Its
// error, or the three summary figures, the Product Summary (a table, closed at first) and one
// closed card per batch, in web's phone layout (below the sm breakpoint web shows each batch, each
// output and each by-product as labelled figures instead of table rows). The eye button opens the
// document (ProductionOutputReportPdf as outputReportHtml in DocumentViewer) with web's Excel
// export, which mobile builds on the device (exporters/productionOutputReport, loaded lazily).

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import type { ProductionOutputReport } from '../../../api/modules/manufacturing/types';
import { useAuth } from '../../../auth/AuthProvider';
import InlineAlert from '../../../components/common/InlineAlert';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import ReportGrid from '../../../components/reports/ReportGrid';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import { outputReportHtml } from './outputReportHtml';
import {
  periodLabel,
  threeDecimals,
  twoDecimals,
  type ReportColors,
} from './productionReportFormat';
import { PRINT_SIZE } from './productionReportHtml';
import { CountPill, DetailItem, DetailRow, ReportAccordion, SummaryCard } from './ReportParts';

const t = dictionary.manufacturing.reports;

type Batch = ProductionOutputReport['batches'][number];

type Props = {
  /** The last report generated; null until the first Generate. */
  report: ProductionOutputReport | null;
  /** The failed Generate's message (web outputError). */
  error: string;
  colors: ReportColors;
};

export default function OutputReport({ report, error, colors }: Props) {
  if (error) return <InlineAlert severity="error">{error}</InlineAlert>;
  // WEB-QUIRK: a report without batches shows nothing at all, not even a message.
  if (!report || !report.batches?.length) return null;
  return <OutputReportView report={report} colors={colors} />;
}

function OutputReportView({
  report,
  colors,
}: {
  report: ProductionOutputReport;
  colors: ReportColors;
}) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser } = useAuth();
  const organization = authOrganization?.organization;
  const userName = authUser?.user?.name;

  const [productsOpen, setProductsOpen] = useState(false);
  const [openBatches, setOpenBatches] = useState<Record<number, boolean>>({});
  const [previewOpen, setPreviewOpen] = useState(false);

  const products = report.summary?.products ?? [];

  const toggleBatch = (batchId: number) =>
    setOpenBatches((state) => ({ ...state, [batchId]: !state[batchId] }));

  // ===== Excel (web: the preview dialog's Excel button) =====
  // The report on screen as a workbook, built on the device.
  const buildExcel = async () => {
    const { exportProductionOutputReportExcel } =
      await import('../../../lib/excel/exporters/productionOutputReport');
    return exportProductionOutputReportExcel({
      report,
      organizationName: organization?.name ?? '',
      userName,
    });
  };

  return (
    <View style={styles.report}>
      <View style={styles.toolbar}>
        <IconButton
          icon="eye-outline"
          style={styles.previewButton}
          accessibilityLabel={dictionary.tooltips.preview}
          onPress={() => setPreviewOpen(true)}
        />
      </View>

      {/* ===== Summary ===== */}
      <SummaryCard
        label={t.totalBatches}
        value={String(report.summary?.total_batches ?? 0)}
        color={colors.header}
        bold
      />
      <SummaryCard
        label={t.totalOutputValue}
        value={twoDecimals(report.summary?.total_output_value)}
        color={colors.header}
        bold
      />
      <SummaryCard
        label={t.byProductValue}
        value={twoDecimals(report.summary?.total_by_product_value)}
        color={colors.header}
        bold
      />

      {/* ===== Product Summary ===== */}
      <ReportAccordion
        expanded={productsOpen}
        onToggle={() => setProductsOpen((open) => !open)}
        header={
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
              {t.productSummary}
            </Text>
            <CountPill label={format(t.productsCount, { count: products.length })} />
          </View>
        }
      >
        <ReportGrid
          columns={[
            { label: t.finishedProduct, width: 170 },
            { label: t.unit, width: 80 },
            { label: t.qtyProduced, width: 120, align: 'right' },
            { label: t.avgUnitCost, width: 120, align: 'right' },
            { label: t.totalValue, width: 130, align: 'right' },
            { label: t.batches, width: 90, align: 'right' },
          ]}
          rows={products.map((item, index) => ({
            key: `${item.product?.id ?? index}-${index}`,
            cells: [
              item.product?.name ?? '',
              item.measurement_unit?.symbol || item.measurement_unit?.name || '',
              threeDecimals(item.total_quantity),
              threeDecimals(item.average_unit_cost),
              twoDecimals(item.total_value),
              String(item.batch_count ?? ''),
            ],
          }))}
          headerColor={colors.header}
          headerTextColor={colors.contrast}
        />
      </ReportAccordion>

      {/* ===== Batches ===== */}
      {report.batches.map((batch) => (
        <BatchCard
          key={batch.id}
          batch={batch}
          expanded={!!openBatches[batch.id]}
          onToggle={() => toggleBatch(batch.id)}
          headingColor={colors.header}
        />
      ))}

      {previewOpen && organization ? (
        <DocumentViewer
          title={t.productOutputReport}
          fileName="production-output-report"
          excelFileName={`product-output-report_${periodLabel(report.period, ' – ')}`}
          html={outputReportHtml({ report, organization, userName })}
          printSize={PRINT_SIZE}
          excel={buildExcel}
          onDismiss={() => setPreviewOpen(false)}
        />
      ) : null}
    </View>
  );
}

/** One batch: its dates, work center and values; open, its outputs and by-products. */
function BatchCard({
  batch,
  expanded,
  onToggle,
  headingColor,
}: {
  batch: Batch;
  expanded: boolean;
  onToggle: () => void;
  headingColor: string;
}) {
  const { palette } = useAppTheme();
  const byProducts = batch.by_products ?? [];

  const heading = (label: string) => (
    <Text style={[styles.heading, { color: headingColor }]}>{label}</Text>
  );

  return (
    <ReportAccordion
      expanded={expanded}
      onToggle={onToggle}
      header={
        <>
          <Text style={[styles.batchNo, { color: palette.textPrimary }]}>{batch.batchNo}</Text>
          <DetailRow>
            <DetailItem label={t.startDate} value={readableDate(batch.start_date, true)} />
            <DetailItem label={t.endDate} value={readableDate(batch.end_date, true)} />
          </DetailRow>
          <DetailItem
            label={t.workCenter}
            value={batch.work_center?.name ?? ''}
            caption={batch.work_center?.cost_center?.name}
          />
          <DetailRow>
            <DetailItem label={t.outputValue} value={twoDecimals(batch.total_output_value)} />
            <DetailItem
              label={t.byProductValue}
              value={twoDecimals(batch.total_by_product_value)}
            />
          </DetailRow>
        </>
      }
    >
      {heading(t.outputs)}
      {(batch.outputs ?? []).map((output) => (
        <View key={output.id} style={[styles.lineCard, { borderColor: palette.divider }]}>
          <Text style={[styles.lineName, { color: palette.textPrimary }]}>
            {output.product?.name}
          </Text>
          <DetailRow>
            <DetailItem label={t.unit} value={output.measurement_unit?.symbol || '-'} />
            <DetailItem label={t.qty} value={threeDecimals(output.quantity)} />
          </DetailRow>
          <DetailRow>
            <DetailItem label={t.unitCost} value={threeDecimals(output.unit_cost)} />
            <DetailItem label={t.valuePercent} value={threeDecimals(output.value_percentage)} />
          </DetailRow>
          <DetailItem label={t.totalValue} value={twoDecimals(output.total_value)} />
        </View>
      ))}

      {heading(t.byProducts)}
      {byProducts.length ? (
        byProducts.map((byProduct) => (
          <View key={byProduct.id} style={[styles.lineCard, { borderColor: palette.divider }]}>
            <Text style={[styles.lineName, { color: palette.textPrimary }]}>
              {byProduct.product?.name}
            </Text>
            <DetailRow>
              <DetailItem label={t.unit} value={byProduct.measurement_unit?.symbol || '-'} />
              <DetailItem label={t.qty} value={threeDecimals(byProduct.quantity)} />
            </DetailRow>
            <DetailItem
              label={t.marketValuePerUnit}
              value={twoDecimals(byProduct.market_value_per_unit)}
            />
            <DetailItem
              label={t.totalMarketValue}
              value={twoDecimals(byProduct.total_market_value)}
            />
          </View>
        ))
      ) : (
        <InlineAlert severity="info">{t.noByProductsForBatch}</InlineAlert>
      )}
    </ReportAccordion>
  );
}

const styles = StyleSheet.create({
  report: { gap: 12 },
  toolbar: { flexDirection: 'row', justifyContent: 'flex-end' },
  // 44pt touch target.
  previewButton: { margin: 0, width: 44, height: 44 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  sectionTitle: { flex: 1, fontFamily: fonts.bold, fontSize: 15 },
  batchNo: { fontFamily: fonts.bold, fontSize: 15 },
  heading: { fontFamily: fonts.bold, fontSize: 15, marginTop: 4 },
  lineCard: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 8 },
  lineName: { fontFamily: fonts.bold },
});
