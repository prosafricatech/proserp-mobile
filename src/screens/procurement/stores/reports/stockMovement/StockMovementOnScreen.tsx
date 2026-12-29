import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type {
  StockMovementResponse,
  StockMovementRow,
} from '../../../../../api/modules/procurement/stores/stock/services';
import type { Organization } from '../../../../../auth/types';
import ReportGrid, {
  type GridColumn,
  type GridGroup,
  type GridRow,
  type GridTotalCell,
} from '../../../../../components/reports/ReportGrid';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { fixed2, quantity4, reportColors } from '../../shared/reportHelpers';

const dict = dictionary.procurement.reports.storeReports.stockMovementReport;

type Props = {
  movementsData: StockMovementResponse;
  organization: Organization;
  financePersonnel: boolean;
  hasManufacturing: boolean;
  emptyKeys: Set<string>;
  withDetails: boolean;
};

type QuantityColumn = {
  key: string;
  label: string;
  get: (movement: StockMovementRow) => number;
  // Purchases, production, transfers in and gains carry their actual cost; the other columns
  // are valued at the latest rate.
  amount?: (movement: StockMovementRow) => number;
};

// Web num(): parseFloat(value || 0).
const num = (value: unknown) => parseFloat(String(value || 0));

// Web parseFloat without a fallback (a missing quantity gives NaN).
const float = (value: unknown) => parseFloat(value as string);

const closingOf = (movement: StockMovementRow) =>
  Math.round(
    (num(movement.opening_balance) +
      num(movement.quantity_received) +
      num(movement.quantity_produced) -
      num(movement.quantity_sold) -
      num(movement.quantity_consumed) -
      num(movement.quantity_transferred_out) +
      num(movement.quantity_transferred_in) +
      num(movement.stock_gain) -
      num(movement.stock_loss)) *
      10000
  ) / 10000;

// Port of live-repo reports/stockMovement/StockMovementOnScreen.jsx: the estimated closing
// value for finance users and the movement table, with quantity and amount sub-columns when
// details are on.
export default function StockMovementOnScreen({
  movementsData,
  organization,
  financePersonnel,
  hasManufacturing,
  emptyKeys,
  withDetails,
}: Props) {
  const { palette, isDark } = useAppTheme();
  const { main, contrast } = reportColors(organization);
  // Web: theme.type === 'dark' ? '#29f096' : main colour (the Jumbo theme keeps `type`). Table
  // headers stay in the main colour.
  const headerColor = isDark ? '#29f096' : main;
  const movements = movementsData.movements;

  // Quantity columns in display order.
  const quantityColumns = (
    [
      { key: 'opening', label: dict.opening, get: (m) => num(m.opening_balance) },
      {
        key: 'purchaseReceived',
        label: dict.purchased,
        get: (m) => num(m.quantity_received),
        amount: (m) => num(m.amount_received),
      },
      ...(hasManufacturing
        ? [
            {
              key: 'produced',
              label: dict.produced,
              get: (m: StockMovementRow) => num(m.quantity_produced),
              amount: (m: StockMovementRow) => num(m.amount_produced),
            },
          ]
        : []),
      {
        key: 'transferIn',
        label: dict.transIn,
        get: (m) => num(m.quantity_transferred_in),
        amount: (m) => num(m.amount_transferred_in),
      },
      { key: 'transferOut', label: dict.transOut, get: (m) => num(m.quantity_transferred_out) },
      {
        key: 'stockGain',
        label: dict.gain,
        get: (m) => num(m.stock_gain),
        amount: (m) => num(m.amount_gain),
      },
      { key: 'stockLoss', label: dict.loss, get: (m) => num(m.stock_loss) },
      { key: 'consumed', label: dict.consumed, get: (m) => num(m.quantity_consumed) },
      { key: 'sold', label: dict.sold, get: (m) => num(m.quantity_sold) },
      { key: 'closing', label: dict.closing, get: closingOf },
    ] as QuantityColumn[]
  ).filter((column) => !emptyKeys.has(column.key));

  const detailed = withDetails && financePersonnel;
  const amountOf = (column: QuantityColumn, movement: StockMovementRow) =>
    column.amount ? column.amount(movement) : num(movement.latest_rate) * column.get(movement);

  // WEB-QUIRK: the header total uses parseFloat without a fallback, so one missing quantity
  // shows NaN.
  const estimatedClosingValue = movements.reduce((total, movement) => {
    const closingBalance =
      float(movement.opening_balance) +
      float(movement.quantity_received) +
      float(movement.quantity_produced) -
      float(movement.quantity_sold) -
      float(movement.quantity_consumed) -
      float(movement.quantity_transferred_out) +
      float(movement.quantity_transferred_in) +
      float(movement.stock_gain) -
      float(movement.stock_loss);
    return total + movement.latest_rate * closingBalance;
  }, 0);

  // ---------- columns ----------
  const columns: GridColumn[] = [
    { label: dict.sn, width: 50 },
    { label: dict.product, width: 200 },
    { label: dict.unit, width: 70 },
    ...(detailed ? [{ label: dict.rate, width: 110, align: 'right' as const }] : []),
    ...quantityColumns.flatMap((column): GridColumn[] =>
      detailed
        ? [
            { label: dict.quantity, width: 100, align: 'right' },
            { label: dict.amount, width: 130, align: 'right' },
          ]
        : [{ label: column.label, width: 100, align: 'right' }]
    ),
    ...(financePersonnel && !detailed
      ? [
          { label: dict.rate, width: 110, align: 'right' as const },
          { label: dict.value, width: 130, align: 'right' as const },
        ]
      : []),
  ];

  // With details each movement label spans its Quantity / Amount pair (web colSpan 2) and the
  // first four columns keep their own labels (web rowSpan 2).
  const groups: GridGroup[] | undefined = detailed
    ? [{ span: 4 }, ...quantityColumns.map((column) => ({ label: column.label, span: 2 }))]
    : undefined;

  // ---------- rows ----------
  const rows: GridRow[] = movements.map((movement, index) => {
    const rate = num(movement.latest_rate);
    return {
      key: String(index),
      cells: [
        String(index + 1),
        movement.name,
        movement.unit_symbol ?? '',
        ...(detailed ? [fixed2(rate)] : []),
        ...quantityColumns.flatMap((column) =>
          detailed
            ? [quantity4(column.get(movement)), fixed2(amountOf(column, movement))]
            : [quantity4(column.get(movement))]
        ),
        ...(financePersonnel && !detailed
          ? [fixed2(rate), fixed2(rate * closingOf(movement))]
          : []),
      ],
    };
  });

  // Detailed totals: the amount of every movement column.
  const total: GridTotalCell[] | undefined =
    detailed && movements.length > 0
      ? [
          { content: dict.total, span: 4 },
          ...quantityColumns.flatMap((column): GridTotalCell[] => [
            { content: '' },
            {
              content: fixed2(
                movements.reduce((sum, movement) => sum + amountOf(column, movement), 0)
              ),
              align: 'right',
            },
          ]),
        ]
      : undefined;

  return (
    <View style={styles.container}>
      {financePersonnel ? (
        <View
          style={[
            styles.summary,
            { backgroundColor: palette.background, borderColor: palette.divider },
          ]}
        >
          <Text style={[styles.summaryLabel, { color: headerColor }]}>
            {dict.estimatedClosingStockValue}
          </Text>
          <Text style={[styles.summaryValue, { color: palette.textPrimary }]}>
            {fixed2(estimatedClosingValue)}
          </Text>
        </View>
      ) : null}

      {movements.length === 0 ? (
        <Text style={[styles.empty, { color: palette.textSecondary }]}>{dict.noData}</Text>
      ) : (
        <ReportGrid
          columns={columns}
          rows={rows}
          groups={groups}
          total={total}
          headerColor={main}
          headerTextColor={contrast}
          monoNumbers
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 16 },
  summary: { padding: 16, borderWidth: 1, borderRadius: 4, gap: 4 },
  summaryLabel: { fontFamily: fonts.medium, fontSize: 14 },
  summaryValue: { fontFamily: fonts.bold, fontSize: 20, fontVariant: ['tabular-nums'] },
  empty: { textAlign: 'center', paddingVertical: 32 },
});
