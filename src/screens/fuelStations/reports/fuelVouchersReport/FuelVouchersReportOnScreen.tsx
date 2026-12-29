// Port of live-repo fuelStation/reports/FuelVouchersReport/FuelVoucherReportOnScreen.tsx: the
// station, client or expense and period the report was run for, then the vouchers with the TOTAL
// row. The date and voucher number stay on the left while the other columns scroll sideways.

import dayjs from 'dayjs';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { FuelVouchersReportRow } from '../../../../api/modules/fuelStations/types';
import { useAuth } from '../../../../auth/AuthProvider';
import FrozenColumnsReportGrid, {
  type GridCell,
  type GridColumn,
  type GridRow,
} from '../../../../components/reports/FrozenColumnsReportGrid';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { headingColor } from '../shared/reportHelpers';
import {
  amountOf,
  fuelVouchersTotals,
  optionalFigure,
  runningBalances,
  showsReceiptColumns,
  showsStakeholderColumn,
  stakeholderColumnLabel,
  stakeholderOf,
  subjectLine,
  type FuelVouchersFilters,
} from './fuelVouchersLayout';

const t = dictionary.fuelStations.reports.fuelVouchers;

const FROZEN: GridColumn[] = [
  { key: 'date', label: t.date, width: 96 },
  { key: 'voucherNo', label: t.voucherNo, width: 112 },
];

type Props = { reportData: FuelVouchersReportRow[]; filters: FuelVouchersFilters };

export default function FuelVouchersReportOnScreen({ reportData, filters }: Props) {
  const { palette, isDark } = useAppTheme();
  const { authOrganization } = useAuth();
  const titleColor = headingColor(authOrganization?.organization, isDark);

  const stakeholderColumn = showsStakeholderColumn(filters);
  const receiptColumns = showsReceiptColumns(filters);
  const subject = subjectLine(filters, reportData);
  const balances = runningBalances(reportData);
  const { totalLts, totalAmount } = fuelVouchersTotals(reportData);

  const figure = (key: string, label: string, width = 104): GridColumn => ({
    key,
    label,
    width,
    align: 'right',
  });
  const columns: GridColumn[] = [
    ...(stakeholderColumn
      ? [{ key: 'stakeholder', label: stakeholderColumnLabel(filters), width: 150 }]
      : []),
    { key: 'reference', label: t.reference, width: 120 },
    { key: 'product', label: t.product, width: 120 },
    { key: 'narration', label: t.narration, width: 170 },
    figure('lts', t.lts, 96),
    figure('price', t.price, 96),
    figure('amount', receiptColumns ? t.debit : t.amount, 112),
    ...(receiptColumns
      ? [figure('credit', t.credit, 112), figure('balance', t.runningBalance, 128)]
      : []),
  ];

  const rows: GridRow[] = reportData.map((row, index) => ({
    key: `${row.voucherNo ?? ''}-${index}`,
    frozen: [dayjs(row.transaction_date).format('DD-MM-YYYY'), row.voucherNo ?? ''],
    cells: [
      ...(stakeholderColumn ? [stakeholderOf(row)] : []),
      row.reference || '',
      row.product?.name ?? '',
      row.narration ?? '',
      optionalFigure(row.quantity),
      optionalFigure(row.price),
      optionalFigure(amountOf(row, filters)),
      ...(receiptColumns ? [optionalFigure(row.credit), optionalFigure(balances[index])] : []),
    ],
  }));

  const total = (text: string): GridCell => ({ text, bold: true });
  const footer = {
    frozen: [total(t.totalCaps), total('')],
    cells: [
      ...(stakeholderColumn ? [total('')] : []),
      total(''),
      total(''),
      total(''),
      total(optionalFigure(totalLts)),
      total(''),
      total(optionalFigure(totalAmount)),
      ...(receiptColumns ? [total(''), total('')] : []),
    ],
  };

  const info = (label: string, value: string) => (
    <View key={label} style={styles.info}>
      <Text variant="labelLarge" style={{ color: titleColor }}>
        {label}
      </Text>
      <Text variant="bodyLarge" style={{ color: palette.textPrimary }}>
        {value}
      </Text>
    </View>
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.infos}>
        {filters.stationName ? info(t.stationName, filters.stationName) : null}
        {subject ? info(subject[0], subject[1]) : null}
        {filters.from && filters.to ? info(t.dateRange, `${filters.from} - ${filters.to}`) : null}
      </View>
      <FrozenColumnsReportGrid frozen={FROZEN} columns={columns} rows={rows} footer={footer} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 16 },
  infos: { gap: 10 },
  info: { gap: 2 },
});
