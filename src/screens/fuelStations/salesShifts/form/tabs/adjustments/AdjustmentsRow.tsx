// Port of live-repo fuelStation/shifts/SaleShiftForm/tabs/adjustments/AdjustmentsRow.jsx: one
// added tank adjustment (fuel, tank, add or subtract, litres, description) with its edit and
// remove buttons.

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { dictionary } from '../../../../../../i18n';
import { fonts } from '../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import { useShiftForm } from '../../ShiftFormContext';
import type { ShiftAdjustmentValue } from '../../shiftForm';
import type { CashierPumpProduct } from '../../shiftMath';
import Adjustments from './Adjustments';

const t = dictionary.fuelStations.shifts;
const tips = dictionary.tooltips;

type Props = {
  adjustment: ShiftAdjustmentValue;
  index: number;
  cashierPumpProducts: CashierPumpProduct[];
  onChange: (adjustment: ShiftAdjustmentValue) => void;
  onRemove: () => void;
};

export default function AdjustmentsRow({
  adjustment,
  index,
  cashierPumpProducts,
  onChange,
  onRemove,
}: Props) {
  const { palette } = useAppTheme();
  const { station } = useShiftForm();
  const [showForm, setShowForm] = useState(false);

  const product = cashierPumpProducts.find((item) => item.id === adjustment.product_id);
  const tank = station.tanks?.find((item) => item.id === adjustment.tank_id);
  const operatorLabel = adjustment.operator === '-' ? t.labels.subtractMinus : t.labels.addPlus;

  if (showForm) {
    return (
      <Adjustments
        cashierPumpProducts={cashierPumpProducts}
        adjustment={adjustment}
        onClose={() => setShowForm(false)}
        onSave={(updated) => {
          onChange(updated);
          setShowForm(false);
        }}
      />
    );
  }

  return (
    <View style={[styles.row, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <Text style={[styles.index, { color: palette.textSecondary }]}>{index + 1}.</Text>
      <View style={styles.details}>
        <View style={styles.line}>
          <Text
            accessibilityLabel={`${tips.product}: ${product?.name ?? ''}`}
            style={[styles.bold, { color: palette.textPrimary }]}
          >
            {product?.name}
          </Text>
          <Text
            accessibilityLabel={`${tips.tank}: ${tank?.name ?? ''}`}
            style={{ color: palette.textSecondary }}
          >
            {tank?.name}
          </Text>
        </View>
        <View style={styles.line}>
          <Text
            accessibilityLabel={`${tips.operator}: ${operatorLabel}`}
            style={{ color: palette.textPrimary }}
          >
            {operatorLabel}
          </Text>
          <Text
            accessibilityLabel={`${tips.quantity}: ${adjustment.quantity?.toLocaleString()}`}
            style={[styles.bold, { color: palette.textPrimary }]}
          >
            {adjustment.quantity?.toLocaleString()}
          </Text>
        </View>
        {adjustment.description ? (
          <Text
            accessibilityLabel={`${tips.description}: ${adjustment.description}`}
            style={[styles.caption, { color: palette.textSecondary }]}
          >
            {adjustment.description}
          </Text>
        ) : null}
      </View>
      <View>
        <IconButton
          icon="pencil-outline"
          size={20}
          accessibilityLabel={tips.editAdjustment}
          onPress={() => setShowForm(true)}
        />
        <IconButton
          icon="close-box"
          size={20}
          iconColor={palette.error}
          accessibilityLabel={tips.removeAdjustment}
          onPress={onRemove}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 8,
    paddingLeft: 12,
    gap: 8,
  },
  index: { paddingTop: 2 },
  details: { flex: 1, gap: 4, paddingTop: 2 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  bold: { fontFamily: fonts.bold },
  caption: { fontSize: 12 },
});
