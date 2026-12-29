// Port of live-repo fuelStation/shifts/SaleShiftForm/FuelPrices.jsx: the station's fuels with
// the selling price at the shift start, read only (the server sets the prices).

import React from 'react';
import { useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import NumberField from './fields/NumberField';
import { useShiftForm } from './ShiftFormContext';

const t = dictionary.fuelStations.shifts;

export default function FuelPrices() {
  const { palette } = useAppTheme();
  const { form, station } = useShiftForm();
  const productPrices = useWatch({ control: form.control, name: 'product_prices' }) ?? [];

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: palette.textPrimary }]}>{t.titles.fuelPrices}</Text>
      {(station.products ?? []).map((product) => (
        <NumberField
          key={product.id}
          label={product.name}
          value={productPrices.find((price) => price.product_id === product.id)?.price ?? ''}
          disabled
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 16 },
});
