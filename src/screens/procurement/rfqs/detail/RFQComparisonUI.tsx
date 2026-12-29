import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Chip, Icon, RadioButton, Text } from 'react-native-paper';
import type {
  RFQ,
  RFQComparison,
  RFQCurrency,
  RFQQuote,
} from '../../../../api/modules/procurement/rfqs/types';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { AlertBox } from '../rfqShared';

const extra = dictionary.procurementExtra.rfqs;
const tips = dictionary.tooltips;

type Props = {
  comparison: RFQComparison;
  rfqDetails?: RFQ;
  // Called with one supplier's selected quotes, keyed by RFQ item id.
  onAward: (selectedQuotes: Record<number, RFQQuote>) => void;
  // Awarding creates a purchase order directly, so it needs Purchases:Create (web canAward).
  canAward: boolean;
};

// Port of live-repo procurement/rfqs/detail/RFQComparisonUI.tsx. Web's wide grid (items ×
// suppliers) becomes one card per item listing every supplier's quote, plus an "Award" card
// with one button per supplier; all figures and selection rules are kept.
export default function RFQComparisonUI({ comparison, rfqDetails, onAward, canAward }: Props) {
  const { palette } = useAppTheme();
  const [selectedQuoteByItem, setSelectedQuoteByItem] = useState<Record<number, RFQQuote>>({});
  const items = useMemo(() => comparison?.items ?? [], [comparison]);

  const suppliers = useMemo(() => {
    const map = new Map<number, { id: number; name: string }>();
    items.forEach((item) =>
      item.quotes.forEach((quote) => {
        if (!map.has(quote.stakeholder.id)) map.set(quote.stakeholder.id, quote.stakeholder);
      })
    );
    return Array.from(map.values());
  }, [items]);

  const currencyBySupplier = useMemo(() => {
    const map = new Map<number, RFQCurrency>();
    (rfqDetails?.responses ?? []).forEach((response) => {
      if (response?.stakeholder?.id && response?.currency) {
        map.set(response.stakeholder.id, response.currency);
      }
    });
    return map;
  }, [rfqDetails]);

  const formatWithCurrency = (value: number | undefined | null, supplierId: number) => {
    if (value === undefined || value === null) return '-';
    const currency = currencyBySupplier.get(supplierId);
    const symbol = currency?.symbol || currency?.code;
    return symbol ? `${symbol} ${value.toLocaleString()}` : value.toLocaleString();
  };

  const bestQuote = (quotes: RFQQuote[]) =>
    quotes.length ? quotes.reduce((min, quote) => (quote.amount < min.amount ? quote : min)) : null;
  const hasUnawardedQuantity = (quote: RFQQuote) => (quote.unawarded_quantity || 0) > 0;
  const displayQuantity = (quote: RFQQuote) =>
    quote.unawarded_quantity !== undefined && quote.unawarded_quantity !== null
      ? quote.unawarded_quantity
      : quote.quantity;

  const selectionsFor = (supplierId: number) =>
    Object.entries(selectedQuoteByItem).reduce<Record<number, RFQQuote>>(
      (selections, [itemId, quote]) => {
        if (quote.stakeholder.id === supplierId) selections[Number(itemId)] = quote;
        return selections;
      },
      {}
    );

  const awardSupplier = (supplierId: number) => {
    const selections = selectionsFor(supplierId);
    if (Object.keys(selections).length === 0) return;
    onAward(selections);
  };

  return (
    <View style={styles.container}>
      <View style={styles.titleRow}>
        <Icon source="chart-box-outline" size={20} color={palette.textPrimary} />
        <Text style={[styles.title, { color: palette.textPrimary }]}>{extra.comparison.title}</Text>
      </View>

      <AlertBox severity="info">{extra.comparison.hint}</AlertBox>

      {suppliers.length === 0 ? (
        <AlertBox severity="warning">{extra.comparison.noQuotes}</AlertBox>
      ) : (
        <>
          {items.map((item) => {
            const best = bestQuote(item.quotes);
            const selectedQuote = selectedQuoteByItem[item.id];
            return (
              <View
                key={item.id}
                style={[
                  styles.card,
                  { borderColor: palette.divider, backgroundColor: palette.paper },
                ]}
              >
                <View style={styles.itemHeader}>
                  <View style={styles.flex}>
                    <Text style={[styles.itemName, { color: palette.textPrimary }]}>
                      {item.product?.item_name || item.product?.name || extra.comparison.item}
                    </Text>
                    {selectedQuote ? (
                      <Text variant="bodySmall" style={{ color: palette.primary }}>
                        {format(extra.comparison.selected, {
                          name: selectedQuote.stakeholder.name,
                        })}
                      </Text>
                    ) : null}
                  </View>
                  <Chip compact mode="outlined" accessibilityLabel={extra.comparison.qty}>
                    {`${item.quantity} ${item.measurement_unit?.symbol || ''}`.trim()}
                  </Chip>
                </View>

                {suppliers.map((supplier) => {
                  const quote = item.quotes.find((q) => q.stakeholder.id === supplier.id);
                  if (!quote) {
                    return (
                      <View
                        key={supplier.id}
                        style={[styles.quote, { borderColor: palette.divider }]}
                      >
                        <Text style={[styles.flex, { color: palette.textPrimary }]}>
                          {supplier.name}
                        </Text>
                        <Text style={{ color: palette.textSecondary }}>
                          {extra.comparison.noQuote}
                        </Text>
                      </View>
                    );
                  }
                  const isSelected = selectedQuote?.id === quote.id;
                  const isBest = best?.id === quote.id;
                  const isAvailable = hasUnawardedQuantity(quote);
                  const quantity = displayQuantity(quote);
                  return (
                    <Pressable
                      key={supplier.id}
                      disabled={!isAvailable}
                      onPress={() =>
                        setSelectedQuoteByItem((current) => ({ ...current, [item.id]: quote }))
                      }
                      accessibilityRole="radio"
                      accessibilityState={{ checked: isSelected, disabled: !isAvailable }}
                      accessibilityHint={
                        isAvailable
                          ? extra.comparison.selectQuote
                          : extra.comparison.noQuantityRemaining
                      }
                      style={[
                        styles.quote,
                        {
                          borderColor: isSelected ? palette.primary : palette.divider,
                        },
                      ]}
                    >
                      <RadioButton.Android
                        value={String(quote.id)}
                        status={isSelected ? 'checked' : 'unchecked'}
                        disabled={!isAvailable}
                        onPress={() =>
                          setSelectedQuoteByItem((current) => ({ ...current, [item.id]: quote }))
                        }
                      />
                      <View style={styles.flex}>
                        <Text style={[styles.supplier, { color: palette.textPrimary }]}>
                          {supplier.name}
                        </Text>
                        <View style={styles.amountRow}>
                          <Text
                            style={[
                              isBest ? styles.best : null,
                              { color: isBest ? palette.success : palette.textPrimary },
                            ]}
                          >
                            {format(extra.comparison.amount, {
                              amount: quote.amount?.toLocaleString() ?? '',
                            })}
                          </Text>
                          {isBest ? (
                            <View accessible accessibilityLabel={tips.bestTotalAmount}>
                              <Icon source="trending-down" size={14} color={palette.success} />
                            </View>
                          ) : null}
                        </View>
                        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                          {format(extra.comparison.rate, {
                            rate: formatWithCurrency(quote.rate, supplier.id),
                          })}
                        </Text>
                        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                          {quote.quantity !== quantity
                            ? format(extra.comparison.quantityAwarded, {
                                quantity: quantity.toLocaleString(),
                                awarded: quote.awarded_quantity,
                              })
                            : format(extra.comparison.quantity, {
                                quantity: quantity.toLocaleString(),
                              })}
                        </Text>
                        {quote.delivery_date ? (
                          <Chip compact mode="outlined" style={styles.dateChip}>
                            {readableDate(quote.delivery_date, false)}
                          </Chip>
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            );
          })}

          <View
            style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}
          >
            <Text style={[styles.itemName, { color: palette.textPrimary }]}>
              {extra.comparison.award}
            </Text>
            {suppliers.map((supplier) => {
              const count = Object.keys(selectionsFor(supplier.id)).length;
              return (
                <View key={supplier.id} style={[styles.awardRow, { borderColor: palette.divider }]}>
                  <Text style={[styles.flex, { color: palette.textPrimary }]}>{supplier.name}</Text>
                  {canAward ? (
                    <Button
                      mode={count > 0 ? 'contained' : 'outlined'}
                      icon="cart-outline"
                      compact
                      disabled={count === 0}
                      onPress={() => awardSupplier(supplier.id)}
                    >
                      {count > 0
                        ? format(extra.comparison.awardCount, { count })
                        : extra.comparison.award}
                    </Button>
                  ) : (
                    <Button
                      mode="outlined"
                      icon="cart-outline"
                      compact
                      disabled
                      accessibilityHint={tips.youDonTHavePermissionTo}
                    >
                      {extra.comparison.award}
                    </Button>
                  )}
                </View>
              );
            })}
            {!canAward ? (
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {tips.youDonTHavePermissionTo}
              </Text>
            ) : null}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 17 },
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
  itemHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  flex: { flex: 1 },
  itemName: { fontFamily: fonts.semiBold, fontSize: 15 },
  quote: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 6,
    paddingRight: 10,
    paddingLeft: 4,
    gap: 4,
  },
  supplier: { fontFamily: fonts.medium },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  best: { fontFamily: fonts.bold },
  dateChip: { alignSelf: 'flex-start', marginTop: 2 },
  awardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
    paddingTop: 8,
  },
});
