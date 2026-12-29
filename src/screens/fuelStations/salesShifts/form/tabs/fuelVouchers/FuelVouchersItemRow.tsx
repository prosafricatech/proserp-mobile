// Port of live-repo fuelStation/shifts/SaleShiftForm/tabs/fuelVouchers/FuelVouchersItemRow.jsx:
// one added fuel voucher (client or "Internal use", expense ledger, fuel, litres, amount at the
// shift price, reference, narration) with its edit and remove buttons. A voucher already on a
// fuel voucher invoice shows a lock instead (the server refuses any change to it).

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, IconButton, Text } from 'react-native-paper';
import type { ProductSellingPrice } from '../../../../../../api/modules/fuelStations/types';
import { dictionary, format } from '../../../../../../i18n';
import { fonts } from '../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import { useShiftForm } from '../../ShiftFormContext';
import type { ShiftVoucherValue } from '../../shiftForm';
import { type CashierPumpProduct, priceOf } from '../../shiftMath';
import FuelVouchers, { INTERNAL_USE_NAME } from './FuelVouchers';

const t = dictionary.fuelStations.shifts;
const tips = dictionary.tooltips;

type Props = {
  voucher: ShiftVoucherValue;
  index: number;
  productPrices: ProductSellingPrice[];
  cashierPumpProducts: CashierPumpProduct[];
  onChange: (voucher: ShiftVoucherValue) => void;
  onRemove: () => void;
};

export default function FuelVouchersItemRow({
  voucher,
  index,
  productPrices,
  cashierPumpProducts,
  onChange,
  onRemove,
}: Props) {
  const { palette } = useAppTheme();
  const { station } = useShiftForm();
  const [showForm, setShowForm] = useState(false);

  // Web reads the product from the products list (ProductsSelectProvider); the station's
  // products hold every fuel a shift can sell.
  const product = station.products?.find((item) => item.id === voucher.product_id);
  const client = voucher.stakeholder;
  const clientName = client
    ? client.id === null && client.name === INTERNAL_USE_NAME
      ? t.hardcoded.calibrationInternalUse
      : client.name
    : t.labels.internalUse;
  const expenseLedger = voucher.expense_ledger;
  const amount = priceOf(productPrices, product?.id) * voucher.quantity;

  if (showForm) {
    return (
      <FuelVouchers
        cashierPumpProducts={cashierPumpProducts}
        productPrices={productPrices}
        voucher={voucher}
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
        <Text
          accessibilityLabel={`${tips.client}: ${clientName}`}
          style={[styles.bold, { color: palette.textPrimary }]}
        >
          {clientName}
        </Text>
        {expenseLedger ? (
          <Text
            accessibilityLabel={`${tips.expenseLedger}: ${expenseLedger.name}`}
            style={{ color: palette.textSecondary }}
          >
            {expenseLedger.name}
          </Text>
        ) : null}
        <Text
          accessibilityLabel={`${tips.product}: ${product?.name ?? ''}`}
          style={{ color: palette.textPrimary }}
        >
          {product?.name}
        </Text>
        <View style={styles.figures}>
          <Text
            accessibilityLabel={`${tips.quantity}: ${voucher.quantity?.toLocaleString()}`}
            style={{ color: palette.textSecondary }}
          >
            {format(t.hardcoded.liters, { value: voucher.quantity?.toLocaleString() })}
          </Text>
          <Text
            accessibilityLabel={`${tips.amount}: ${amount.toLocaleString()}`}
            style={[styles.bold, { color: palette.textPrimary }]}
          >
            {amount.toLocaleString()}
          </Text>
        </View>
        {voucher.reference ? (
          <Text
            accessibilityLabel={`${tips.reference}: ${voucher.reference}`}
            style={[styles.caption, { color: palette.textSecondary }]}
          >
            {voucher.reference}
          </Text>
        ) : null}
        {voucher.narration ? (
          <Text
            accessibilityLabel={`${tips.narration}: ${voucher.narration}`}
            style={[styles.caption, { color: palette.textSecondary }]}
          >
            {voucher.narration}
          </Text>
        ) : null}
        {voucher.fuel_voucher_invoice_id ? (
          // Web shows this as the lock's tooltip; a phone has no hover, so it is written out.
          <Text style={[styles.caption, { color: palette.textSecondary }]}>
            {format(t.messages.invoicedVoucher, { invoiceNo: voucher.invoice_no ?? '' })}
          </Text>
        ) : null}
      </View>
      {voucher.fuel_voucher_invoice_id ? (
        <View style={styles.lock}>
          <Icon source="lock-outline" size={20} color={palette.textSecondary} />
        </View>
      ) : (
        <View style={styles.actions}>
          <IconButton
            icon="pencil-outline"
            size={20}
            accessibilityLabel={tips.editFuelVoucher}
            onPress={() => setShowForm(true)}
          />
          <IconButton
            icon="close-box"
            size={20}
            iconColor={palette.error}
            accessibilityLabel={tips.removeFuelVoucher}
            onPress={onRemove}
          />
        </View>
      )}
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
  details: { flex: 1, gap: 2, paddingTop: 2 },
  figures: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  bold: { fontFamily: fonts.bold },
  caption: { fontSize: 12 },
  lock: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'column' },
});
