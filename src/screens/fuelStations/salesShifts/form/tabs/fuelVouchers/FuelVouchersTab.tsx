// Port of live-repo fuelStation/shifts/SaleShiftForm/tabs/fuelVouchers/FuelVouchersTab.jsx: the
// cashier's fuel vouchers: the add form, then one row per voucher. Web keeps a local copy in
// CashierAccordion and writes it back to the form; here the rows are the form value itself.

import React from 'react';
import { useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { dictionary } from '../../../../../../i18n';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import { useShiftForm } from '../../ShiftFormContext';
import type { ShiftVoucherValue } from '../../shiftForm';
import type { CashierPumpProduct } from '../../shiftMath';
import FuelVouchers from './FuelVouchers';
import FuelVouchersItemRow from './FuelVouchersItemRow';

const t = dictionary.fuelStations.shifts;

type Props = {
  cashierIndex: number;
  cashierPumpProducts: CashierPumpProduct[];
};

export default function FuelVouchersTab({ cashierIndex, cashierPumpProducts }: Props) {
  const { palette } = useAppTheme();
  const { form, markChanged } = useShiftForm();
  const { control, getValues, setValue } = form;
  const productPrices = useWatch({ control, name: 'product_prices' }) ?? [];
  const watchedVouchers = useWatch({ control, name: `cashiers.${cashierIndex}.fuel_vouchers` });
  const vouchers = Array.isArray(watchedVouchers) ? watchedVouchers : [];

  // Web updateFuelVouchers: every change goes back to the form (validated, dirty). Reading the
  // current list keeps two quick changes from overwriting each other.
  const updateVouchers = (update: (current: ShiftVoucherValue[]) => ShiftVoucherValue[]) => {
    const current = getValues(`cashiers.${cashierIndex}.fuel_vouchers`) ?? [];
    setValue(`cashiers.${cashierIndex}.fuel_vouchers`, update(current), {
      shouldValidate: true,
      shouldDirty: true,
    });
    markChanged();
  };

  return (
    <View style={styles.container}>
      <FuelVouchers
        cashierPumpProducts={cashierPumpProducts}
        productPrices={productPrices}
        onSave={(voucher) => updateVouchers((current) => [...current, voucher])}
      />

      {vouchers.map((voucher, index) => (
        <FuelVouchersItemRow
          // Web keys the rows by position too.
          key={index}
          voucher={voucher}
          index={index}
          productPrices={productPrices}
          cashierPumpProducts={cashierPumpProducts}
          onChange={(updated) =>
            updateVouchers((current) => current.map((item, i) => (i === index ? updated : item)))
          }
          onRemove={() => updateVouchers((current) => current.filter((_, i) => i !== index))}
        />
      ))}

      {vouchers.length === 0 ? (
        <Text style={[styles.empty, { color: palette.textSecondary }]}>
          {t.messages.noFuelVouchers}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  empty: { textAlign: 'center', paddingVertical: 24 },
});
