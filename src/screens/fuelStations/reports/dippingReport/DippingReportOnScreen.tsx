// Port of the tables of live-repo fuelStation/reports/dippingReport/DippingReportPDF.jsx, shown on
// the phone: web shows the report only as its PDF, which a phone cannot show inline, so each
// dipping (and the Summary) is a table here, with the product and tank kept on the left while
// the figures scroll sideways. The same figures as the PDF (dippingReportData); the PDF itself
// opens from the report's PDF button.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { DippingReportEntry } from '../../../../api/modules/fuelStations/types';
import { useAuth } from '../../../../auth/AuthProvider';
import FrozenColumnsReportGrid, {
  type GridColumn,
  type GridRow,
} from '../../../../components/reports/FrozenColumnsReportGrid';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { pdfFigure } from '../shared/fuelReportHtml';
import { headingColor } from '../shared/reportHelpers';
import {
  dippingTotals,
  summarizeDippings,
  tankDifferenceOf,
  withAccumulatedDeviation,
  type DippingTotals,
} from './dippingReportData';
import type { DippingToggles } from './dippingReportHtml';

const t = dictionary.fuelStations.reports.dipping;

type Line = {
  tank: string;
  opening?: number | null;
  stock_in?: number | null;
  stock_out?: number | null;
  reading?: number | null;
  deviation?: number | null;
  calculated_stock?: number | null;
  cummulative_deviation?: number | null;
  tankDifference: number;
  cumulative: number;
};

type Group = { name: string; lines: Line[]; totals: DippingTotals };

type Props = {
  reportData: DippingReportEntry[];
  /** The period the report was run for (the Summary's). */
  from: string;
  to: string;
  toggles: DippingToggles;
};

export default function DippingReportOnScreen({ reportData, from, to, toggles }: Props) {
  const { palette, isDark } = useAppTheme();
  const { authOrganization } = useAuth();
  const titleColor = headingColor(authOrganization?.organization, isDark);
  const { showCumulativeDeviation, showCalculatedStock } = toggles;

  const frozen: GridColumn[] = [
    { key: 'product', label: t.product, width: 92 },
    { key: 'tank', label: t.tank, width: 92 },
  ];
  const figure = (key: string, label: string, width = 104): GridColumn => ({
    key,
    label,
    width,
    align: 'right',
  });
  const columns: GridColumn[] = [
    figure('opening', t.opening),
    figure('stockIn', t.stockIn),
    figure('stockOut', t.stockOut),
    figure('closing', t.closing),
    figure('tankDifference', t.tankDifference, 112),
    figure('deviation', t.deviation),
    ...(showCumulativeDeviation ? [figure('cumulative', t.cumulativeDeviation, 120)] : []),
    ...(showCalculatedStock ? [figure('calculatedStock', t.calculatedStock, 112)] : []),
    ...(showCumulativeDeviation ? [figure('stockDeviation', t.stockDeviation, 112)] : []),
  ];

  // Each product's tanks, then its TOTAL row (web leaves the TOTAL's cumulative cell empty).
  const rows = (groups: Group[], prefix: string): GridRow[] =>
    groups.flatMap((group, groupIndex) => [
      ...group.lines.map<GridRow>((line, index) => ({
        key: `${prefix}-${groupIndex}-${index}`,
        frozen: [index === 0 ? group.name : '', line.tank],
        cells: [
          pdfFigure(line.opening),
          pdfFigure(line.stock_in),
          pdfFigure(line.stock_out),
          pdfFigure(line.reading),
          pdfFigure(line.tankDifference),
          pdfFigure(line.deviation),
          ...(showCumulativeDeviation ? [pdfFigure(line.cumulative)] : []),
          ...(showCalculatedStock ? [pdfFigure(line.calculated_stock)] : []),
          ...(showCumulativeDeviation ? [pdfFigure(line.cummulative_deviation)] : []),
        ],
      })),
      {
        key: `${prefix}-${groupIndex}-total`,
        frozen: [group.lines.length === 0 ? group.name : '', { text: t.totalCaps, bold: true }],
        cells: [
          group.totals.opening,
          group.totals.stockIn,
          group.totals.stockOut,
          group.totals.reading,
          group.totals.tankDifference,
          group.totals.deviation,
          ...(showCumulativeDeviation ? [null] : []),
          ...(showCalculatedStock ? [group.totals.calculatedStock] : []),
          ...(showCumulativeDeviation ? [group.totals.cumulativeDeviation] : []),
        ].map((value) => ({ text: value === null ? '' : pdfFigure(value), bold: true })),
        background: `${palette.primary}1F`,
      },
    ]);

  const dippings = withAccumulatedDeviation(reportData);
  const summary: Group[] = summarizeDippings(reportData).map((product) => ({
    name: product.name,
    lines: product.tanks.map((tank) => ({
      ...tank,
      tankDifference: tank.tank_difference,
      cumulative: tank.running_deviation,
    })),
    totals: dippingTotals(product.tanks),
  }));

  return (
    <View style={styles.wrap}>
      {dippings.map((dipping, index) => {
        const groups: Group[] = dipping.readings.map((reading) => ({
          name: reading.name,
          lines: reading.tanks.map((tank) => ({
            ...tank,
            tankDifference: tankDifferenceOf(tank),
            cumulative: tank.accumulated_deviation,
          })),
          totals: dippingTotals(reading.tanks),
        }));

        return (
          <View key={`${dipping.dippingNo ?? ''}-${index}`} style={styles.block}>
            <View style={styles.blockHead}>
              <Text style={[styles.blockTitle, { color: palette.textPrimary }]}>
                {dipping.dippingNo ?? ''}
              </Text>
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {`${t.period}: ${readableDate(dipping.from, true)} ${t.toWord} ${readableDate(
                  dipping.to,
                  true
                )}`}
              </Text>
            </View>
            <FrozenColumnsReportGrid
              frozen={frozen}
              columns={columns}
              rows={rows(groups, `d${index}`)}
            />
          </View>
        );
      })}

      <View style={styles.block}>
        <View style={styles.blockHead}>
          <Text style={[styles.summaryTitle, { color: titleColor }]}>{t.summary}</Text>
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {`${t.period}: ${readableDate(from, true)} ${t.toWord} ${readableDate(to, true)}`}
          </Text>
        </View>
        <FrozenColumnsReportGrid
          frozen={frozen}
          columns={columns}
          rows={rows(summary, 'summary')}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 20 },
  block: { gap: 6 },
  blockHead: { gap: 2 },
  blockTitle: { fontFamily: fonts.semiBold },
  summaryTitle: { fontFamily: fonts.bold, fontSize: 16 },
});
