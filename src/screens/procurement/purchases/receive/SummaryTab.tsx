import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useAuth } from '../../../../auth/AuthProvider';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { currency as currencyAmount, twoDecimals } from '../../../dashboard/format';
import type { SummaryRow } from './receiveMath';

const t = dictionary.procurement.forms.purchases.receive.summary;
const extra = dictionary.procurementExtra.grns.receive;

// toLocaleString() as web prints it (en-US, up to 3 decimals).
const plain = (value: unknown) => Number(value ?? 0).toLocaleString('en-US');

export type CostSummaryRow = {
  costName?: string;
  itemCurrency: string | null;
  exchangeRate?: number | null;
  amount?: number | null;
};

type Props = {
  orderCurrency: { code?: string; symbol?: string };
  baseCurrency?: string;
  withPrices: boolean;
  rows: SummaryRow[];
  total: number;
  costTotal: number;
  costs: CostSummaryRow[];
  costsTotal: number;
};

// Port of live-repo receiveFormTabs/SummaryTab.jsx: the received items and additional costs
// tables become cards, with the same columns, totals and price permission.
export default function SummaryTab({
  orderCurrency,
  baseCurrency = '',
  withPrices,
  rows,
  total,
  costTotal,
  costs,
  costsTotal,
}: Props) {
  const { palette, isDark } = useAppTheme();
  const { authOrganization } = useAuth();
  const settings = authOrganization?.organization.settings;
  const mainColor: string = settings?.main_color || palette.primary;
  const contrastText: string = settings?.contrast_text || palette.primaryContrast;
  const lightColor: string = isDark
    ? palette.background
    : settings?.light_color || palette.background;
  const received = rows.filter((item) => item.receivedQuantity > 0);

  const field = (label: string, value: string, strong = false) => (
    <View style={styles.field}>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={[strong ? styles.strong : null, { color: palette.textPrimary }]}>{value}</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <Text variant="titleMedium" style={[styles.title, { color: palette.textPrimary }]}>
        {t.titles.receivedItems}
      </Text>
      {received.map((item, index) => (
        <View
          key={index}
          style={[
            styles.card,
            {
              borderColor: palette.divider,
              backgroundColor: index % 2 === 0 ? palette.paper : lightColor,
            },
          ]}
        >
          <Text style={[styles.strong, { color: palette.textPrimary }]}>
            {index + 1}. {item.product}
          </Text>
          <View style={styles.grid}>
            {field(t.headers.unit, item.unit ?? '')}
            {field(t.headers.quantity, String(item.receivedQuantity))}
            {withPrices ? (
              <>
                {field(t.headers.unitPrice, plain(item.rate))}
                {field(
                  t.headers.amount,
                  currencyAmount(item.receivedQuantity * item.rate, orderCurrency.code ?? '')
                )}
                {field(
                  format(t.headers.costPerUnit, { currency: baseCurrency }),
                  twoDecimals(item.exchangeRate * item.rate * item.costfactor)
                )}
                {field(
                  format(t.headers.amountWithCurrency, { currency: baseCurrency }),
                  twoDecimals(
                    item.exchangeRate * item.rate * item.costfactor * item.receivedQuantity
                  )
                )}
              </>
            ) : null}
          </View>
        </View>
      ))}
      {withPrices ? (
        <View style={[styles.totalRow, { backgroundColor: mainColor }]}>
          <Text style={[styles.headText, { color: contrastText }]}>{extra.total}</Text>
          <View style={styles.totals}>
            <Text
              style={[styles.headText, { color: contrastText }]}
              accessibilityLabel={`${t.headers.amount}: ${orderCurrency.symbol ?? ''} ${plain(total)}`}
            >
              {orderCurrency.symbol} {plain(total)}
            </Text>
            <Text
              style={[styles.headText, { color: contrastText }]}
              accessibilityLabel={`${format(t.headers.amountWithCurrency, { currency: baseCurrency })}: ${plain(costTotal)}`}
            >
              {plain(costTotal)}
            </Text>
          </View>
        </View>
      ) : null}

      {costs.length > 0 ? (
        <>
          <Text variant="titleMedium" style={[styles.title, { color: palette.textPrimary }]}>
            {t.titles.additionalCosts}
          </Text>
          {costs.map((item, index) => (
            <View
              key={index}
              style={[
                styles.card,
                {
                  borderColor: palette.divider,
                  backgroundColor: index % 2 === 0 ? palette.paper : lightColor,
                },
              ]}
            >
              <Text style={[styles.strong, { color: palette.textPrimary }]}>
                {index + 1}. {item.costName}
              </Text>
              <View style={styles.grid}>
                {field(t.headers.exchangeRate, plain(item.exchangeRate))}
                {field(t.headers.amount, `${item.itemCurrency ?? ''} ${plain(item.amount)}`)}
              </View>
            </View>
          ))}
          <View style={[styles.card, { borderColor: palette.divider }]}>
            {field(
              format(t.headers.totalAdditionalCosts, { currency: baseCurrency }),
              plain(costsTotal),
              true
            )}
            {field(
              format(t.headers.totalValueOfGoods, { currency: baseCurrency }),
              plain(costTotal),
              true
            )}
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  title: { textAlign: 'center', fontFamily: fonts.semiBold },
  headText: { fontFamily: fonts.semiBold },
  card: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  field: { width: '50%', paddingRight: 8 },
  strong: { fontFamily: fonts.semiBold },
  totalRow: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  totals: { alignItems: 'flex-end', gap: 2 },
});
