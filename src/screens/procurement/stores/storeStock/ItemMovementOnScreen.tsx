import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { ProductMovementsResponse } from '../../../../api/modules/procurement/stores/stock/services';
import { useAuth } from '../../../../auth/AuthProvider';
import ReportGrid, {
  type GridColumn,
  type GridRow,
  type GridTotalCell,
} from '../../../../components/reports/ReportGrid';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { reportColors } from '../shared/reportHelpers';
import { buildItemMovementRows, fmtAmt, fmtQty } from './itemMovementRows';

const t = dictionary.procurementExtra.stores.itemMovement;

// Port of live-repo storeStock/ItemMovementOnScreen.jsx. Finance users (Accounts:Reports or
// Store:Values) see quantity, rate and amount for inward, outward and balance; others see
// quantities only.
export default function ItemMovementOnScreen({
  movementsData,
  financePersonnel,
  baseCurrency,
}: {
  movementsData: ProductMovementsResponse;
  financePersonnel: boolean;
  baseCurrency?: { code: string } | null;
}) {
  const { palette, isDark } = useAppTheme();
  const { authOrganization } = useAuth();
  const { main, contrast } = reportColors(authOrganization?.organization);
  // Web: theme.type === 'dark' ? '#29f096' : main colour (the Jumbo theme keeps `type`). Table
  // headers stay in the main colour.
  const headerColor = isDark ? '#29f096' : main;
  const { tableRows, totalInQty, totalInAmount, totalOutQty, totalOutAmount } =
    buildItemMovementRows(movementsData.movements);

  const columns: GridColumn[] = [
    { label: t.date, width: 140 },
    { label: t.reference, width: 130 },
    { label: t.details, width: 220 },
    ...(financePersonnel
      ? [
          { label: t.qnty, width: 80, align: 'right' as const },
          { label: t.rate, width: 100, align: 'right' as const },
          { label: t.amount, width: 120, align: 'right' as const },
          { label: t.qnty, width: 80, align: 'right' as const },
          { label: t.rate, width: 100, align: 'right' as const },
          { label: t.amount, width: 120, align: 'right' as const },
          { label: t.qnty, width: 80, align: 'right' as const },
          { label: t.avgCost, width: 100, align: 'right' as const },
          { label: t.amount, width: 120, align: 'right' as const },
        ]
      : [
          { label: t.qntyIn, width: 100, align: 'right' as const },
          { label: t.qntyOut, width: 100, align: 'right' as const },
          { label: t.balanceShort, width: 110, align: 'right' as const },
        ]),
  ];

  const rows: GridRow[] = tableRows.map((row, index) => {
    const opening = row.isOpeningBalance;
    const base = [
      readableDate(row.date),
      { text: row.reference ?? '', bold: opening },
      { text: row.description ?? '', bold: opening, caption: row.reference || undefined },
    ];
    const cells = financePersonnel
      ? [
          opening ? '-' : fmtQty(row.inQty),
          opening ? '-' : fmtAmt(row.inRate),
          opening ? '-' : fmtAmt(row.inAmount),
          opening ? '-' : fmtQty(row.outQty),
          // WEB-QUIRK: `fmtAmtRow(selling_price) ?? fmtAmtRow(outRate)` never falls back (the
          // formatter returns '-', not null), so the outward rate is the selling price or '-'.
          opening ? '-' : fmtAmt(row.selling_price),
          opening ? '-' : fmtAmt(row.outAmount),
          fmtQty(row.balanceQty),
          fmtAmt(row.avgCost),
          fmtAmt(row.balanceAmount),
        ]
      : [
          opening ? '-' : fmtQty(row.inQty),
          opening ? '-' : fmtQty(row.outQty),
          fmtQty(row.balanceQty),
        ];
    return { key: `${row.date}-${index}`, cells: [...base, ...cells] };
  });

  const total: GridTotalCell[] | undefined =
    movementsData.movements.length > 0
      ? [
          { content: t.total, span: 3 },
          ...(financePersonnel
            ? [
                { content: fmtQty(totalInQty) },
                { content: '' },
                { content: fmtAmt(totalInAmount) },
                { content: fmtQty(totalOutQty) },
                { content: '' },
                { content: fmtAmt(totalOutAmount) },
                { content: '' },
                { content: '' },
                { content: '' },
              ]
            : [{ content: fmtQty(totalInQty) }, { content: fmtQty(totalOutQty) }, { content: '' }]),
        ]
      : undefined;

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.title, { color: headerColor }]}>
        {format(t.onScreenTitle, {
          name: movementsData.filters?.product?.name?.toUpperCase() ?? '',
        })}
      </Text>
      {financePersonnel && baseCurrency?.code ? (
        <Text style={[styles.currency, { color: palette.textSecondary }]}>
          {format(t.currency, { code: baseCurrency.code })}
        </Text>
      ) : null}
      <ReportGrid
        columns={columns}
        groups={
          financePersonnel
            ? [
                { span: 1 },
                { span: 1 },
                { span: 1 },
                { label: t.inward, span: 3 },
                { label: t.outward, span: 3 },
                { label: t.balance, span: 3 },
              ]
            : undefined
        }
        rows={rows}
        total={total}
        headerColor={main}
        headerTextColor={contrast}
        totalColor={main}
        totalTextColor={contrast}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 18, textAlign: 'center' },
  currency: { textAlign: 'center', marginBottom: 8 },
});
