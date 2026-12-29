import React from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import type { ReceiveCost } from './receiveMath';

const extra = dictionary.procurementExtra.grns.receive;
const tips = dictionary.tooltips;

const twoDecimals = (value: unknown) =>
  parseFloat(String(value)).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

type Props = {
  additionalCost: ReceiveCost;
  index: number;
  onEdit: () => void;
  onRemove: () => void;
};

// Port of live-repo receiveFormTabs/AdditionalCosts/AdditionalCostsTabRow.jsx (the read-only
// row). While a row is edited the receive form shows AdditionalCostsTab in its place.
export default function AdditionalCostsTabRow({ additionalCost, index, onEdit, onRemove }: Props) {
  const { palette } = useAppTheme();
  const name = additionalCost.credit_ledger_name || additionalCost.name || '';
  const currencyName = additionalCost.currency_name || additionalCost.currency?.name || '';
  const exchangeRate = twoDecimals(additionalCost.exchange_rate);
  const amount = twoDecimals(additionalCost.amount ?? 0);

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <View style={styles.body}>
        <View style={styles.row}>
          <Text style={[styles.index, { color: palette.textSecondary }]}>{index + 1}.</Text>
          <View style={styles.flex}>
            <Text
              style={[styles.name, { color: palette.textPrimary }]}
              accessibilityLabel={`${tips.costName}: ${name}`}
            >
              {name}
            </Text>
            {additionalCost.owed_to_supplier === false ? (
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {extra.notOwedToSupplier}
              </Text>
            ) : additionalCost.vat_exempted ? (
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {extra.vatExempt}
              </Text>
            ) : null}
          </View>
          {additionalCost.reference ? (
            <Text
              style={{ color: palette.textPrimary }}
              accessibilityLabel={`${tips.reference}: ${additionalCost.reference}`}
            >
              {additionalCost.reference}
            </Text>
          ) : null}
        </View>
        <View style={styles.row}>
          <Text
            style={[styles.flex, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.currency}: ${currencyName}`}
          >
            {currencyName}
          </Text>
          <Text
            style={{ color: palette.textPrimary }}
            accessibilityLabel={`${tips.exchangeRate}: ${exchangeRate}`}
          >
            {exchangeRate}
          </Text>
          <Text
            style={[styles.amount, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.amount}: ${amount}`}
          >
            {amount}
          </Text>
        </View>
      </View>
      <View>
        <IconButton
          icon="pencil-outline"
          size={20}
          accessibilityLabel={tips.editAdditionalCost}
          onPress={onEdit}
        />
        <IconButton
          icon="close-box"
          size={20}
          iconColor={palette.error}
          accessibilityLabel={tips.removeAdditionalCost}
          onPress={onRemove}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingLeft: 10,
    paddingVertical: 4,
  },
  body: { flex: 1, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  flex: { flex: 1 },
  index: { fontFamily: fonts.medium },
  name: { fontFamily: fonts.medium },
  amount: { fontFamily: fonts.semiBold, minWidth: 80, textAlign: 'right' },
});
