// Port of live-repo production/batches/form/PBSummary.jsx: the Summary tab. Four tables, each
// shown when it has rows: inventory consumptions (saved and new), other expenses, by-products
// and outputs, each with its total in the organization's main colour. An output's amount is its
// value percentage of (inputs + other expenses − by-products), and its unit cost that amount per
// unit. Web's tables become cards on a phone: a card per row with the columns as labelled values.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type {
  BatchByProduct,
  BatchInventoryInput,
  BatchLedgerExpense,
  BatchOutput,
} from '../../../../api/modules/manufacturing/types';
import { useAuth } from '../../../../auth/AuthProvider';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { amount2, lineUnitSymbol, plainNumber } from './batchForm';

const t = dictionary.manufacturing.batches;
const s = t.summary;
const l = t.labels;

// Web's dark theme action.hover and MUI's light action.selected (the striped rows).
const DARK_STRIPE = '#323b4f';
const LIGHT_STRIPE = 'rgba(0, 0, 0, 0.08)';

type SummaryRow = {
  title: string;
  details: { label: string; value: string }[];
};

type Colors = { mainColor: string; contrastText: string; stripe: string };

function SummarySection({
  title,
  rows,
  total,
  colors,
}: {
  title: string;
  rows: SummaryRow[];
  total: string;
  colors: Colors;
}) {
  const { palette } = useAppTheme();

  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.mainColor }]}>{title}</Text>
      {rows.map((row, index) => (
        <View
          key={index}
          style={[
            styles.row,
            {
              borderColor: palette.divider,
              backgroundColor: index % 2 === 0 ? palette.paper : colors.stripe,
            },
          ]}
        >
          <View style={styles.rowTop}>
            <Text style={[styles.rowTitle, { color: palette.textPrimary }]}>
              {`${index + 1}. ${row.title}`}
            </Text>
          </View>
          <View style={styles.details}>
            {row.details
              .filter((detail) => detail.value !== '')
              .map((detail) => (
                <View key={detail.label} style={styles.detail}>
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    {detail.label}
                  </Text>
                  <Text style={{ color: palette.textPrimary }}>{detail.value}</Text>
                </View>
              ))}
          </View>
        </View>
      ))}
      <View style={[styles.total, { backgroundColor: colors.mainColor }]}>
        <Text style={[styles.totalText, { color: colors.contrastText }]}>{s.totalAmount}</Text>
        <Text style={[styles.totalText, { color: colors.contrastText }]}>{total}</Text>
      </View>
    </View>
  );
}

type Props = {
  /** The saved consumptions' items and the new inputs (web combinedInputsConsumptions). */
  inputs: BatchInventoryInput[];
  expenses: BatchLedgerExpense[];
  byProducts: BatchByProduct[];
  outputs: BatchOutput[];
};

export default function PBSummary({ inputs, expenses, byProducts, outputs }: Props) {
  const { palette, isDark } = useAppTheme();
  const { authOrganization } = useAuth();
  const settings = authOrganization?.organization.settings;
  const colors: Colors = {
    mainColor: settings?.main_color || palette.primary,
    contrastText: settings?.contrast_text || palette.primaryContrast,
    stripe: isDark ? DARK_STRIPE : settings?.light_color || LIGHT_STRIPE,
  };

  // ---------- Totals (web) ----------
  const inputCost = (item: BatchInventoryInput) => item.unit_cost || item.rate;
  const inputAmount = (item: BatchInventoryInput) =>
    Number(inputCost(item)) * Number(item.quantity) || 0;
  const expenseAmount = (item: BatchLedgerExpense) =>
    Number(item.quantity) * Number(item.rate) || 0;
  const byProductAmount = (item: BatchByProduct) =>
    Number(item.quantity) * Number(item.market_value) || 0;

  const totalInputs = inputs.reduce((total, item) => total + inputAmount(item), 0);
  // WEB-QUIRK: the expenses are added as typed, whatever their currency's exchange rate.
  const totalExpenses = expenses.reduce((total, item) => total + expenseAmount(item), 0);
  const totalByProducts = byProducts.reduce((total, item) => total + byProductAmount(item), 0);
  const netCost = totalInputs + totalExpenses - totalByProducts;
  const outputAmount = (item: BatchOutput) => (Number(item.value_percentage) / 100) * netCost;
  const totalOutputs = outputs.reduce((total, item) => total + outputAmount(item), 0);

  const quantityText = (item: {
    quantity: number | null;
    unit_symbol?: string | null;
    measurement_unit?: { symbol?: string } | null;
    product?: { unit_symbol?: string } | null;
  }) => `${plainNumber(item.quantity)} ${lineUnitSymbol(item)}`.trim();

  return (
    <View style={styles.container}>
      {inputs.length > 0 ? (
        <SummarySection
          title={s.inventoryConsumptions}
          colors={colors}
          total={amount2(totalInputs)}
          rows={inputs.map((item) => {
            const cost = inputCost(item);
            return {
              title: item.product?.name ?? '',
              details: [
                { label: s.date, value: readableDate(item.consumption_date) },
                { label: s.consumptionNo, value: item.consumptionNo ?? '' },
                { label: l.quantity, value: quantityText(item) },
                {
                  label: s.averageCost,
                  value: cost === null || cost === undefined ? '0' : amount2(Number(cost)),
                },
                { label: l.amount, value: amount2(inputAmount(item)) },
                { label: s.description, value: item.description || item.remarks || '' },
              ],
            };
          })}
        />
      ) : null}

      {expenses.length > 0 ? (
        <SummarySection
          title={s.otherExpenses}
          colors={colors}
          total={amount2(totalExpenses)}
          rows={expenses.map((item) => ({
            title: item.ledger?.name ?? '',
            details: [
              { label: l.quantity, value: plainNumber(item.quantity) },
              { label: l.rate, value: amount2(item.rate) },
              { label: l.amount, value: amount2(expenseAmount(item)) },
            ],
          }))}
        />
      ) : null}

      {byProducts.length > 0 ? (
        <SummarySection
          title={s.byProducts}
          colors={colors}
          total={amount2(totalByProducts)}
          rows={byProducts.map((item) => ({
            title: item.product?.name ?? '',
            details: [
              { label: l.store, value: item.store?.name ?? '' },
              { label: l.quantity, value: quantityText(item) },
              {
                label: l.marketValue,
                value:
                  item.market_value === null || item.market_value === undefined
                    ? ''
                    : amount2(item.market_value),
              },
              { label: l.amount, value: amount2(byProductAmount(item)) },
              { label: l.remarks, value: item.description || item.remarks || '' },
            ],
          }))}
        />
      ) : null}

      {outputs.length > 0 ? (
        <SummarySection
          title={s.outputs}
          colors={colors}
          total={amount2(totalOutputs)}
          rows={outputs.map((item) => ({
            title: item.product?.name ?? '',
            details: [
              { label: l.quantity, value: quantityText(item) },
              { label: s.unitCost, value: amount2(outputAmount(item) / Number(item.quantity)) },
              { label: l.amount, value: amount2(outputAmount(item)) },
              { label: s.valuePercent, value: `${item.value_percentage}%` },
              { label: l.remarks, value: item.description || item.remarks || '' },
            ],
          }))}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 20 },
  section: { gap: 6 },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 17, textAlign: 'center', marginBottom: 4 },
  row: { borderWidth: 1, borderRadius: 8, padding: 10, gap: 6 },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  rowTitle: { flex: 1, fontFamily: fonts.semiBold },
  details: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 },
  detail: { minWidth: 90 },
  label: { fontSize: 12 },
  total: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  totalText: { fontFamily: fonts.bold },
});
