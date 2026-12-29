// Port of live-repo
// fuelStation/shifts/SaleShiftForm/tabs/fuelVouchers/DiscountCalculatorDialog.jsx: litres and a
// discount per litre give the discount and the net amount sold; Apply puts the net amount (and
// its litres at the unit price) on the voucher.

import React, { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Button, Dialog, Divider, Portal, Text } from 'react-native-paper';
import { dictionary, format } from '../../../../../../i18n';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import NumberField from '../../fields/NumberField';

const t = dictionary.fuelStations.shifts;

type Props = {
  open: boolean;
  onClose: () => void;
  onSubmit: (result: {
    discountQuantity: number;
    discountRate: number;
    discountAmount: number;
    netAmount: number;
  }) => void;
  productPrice: number;
};

export default function DiscountCalculatorDialog({ open, onClose, onSubmit, productPrice }: Props) {
  const { palette } = useAppTheme();
  const [discountQuantity, setDiscountQuantity] = useState<number | null>(null);
  const [discountRate, setDiscountRate] = useState<number | null>(null);

  // Web keeps these in state through an effect; they follow the two inputs.
  const quantityValue = Number(discountQuantity) || 0;
  const rateValue = Number(discountRate) || 0;
  const grossAmount = quantityValue * (productPrice || 0);
  const discountAmount = quantityValue > 0 ? quantityValue * rateValue : null;
  const netAmount = quantityValue > 0 ? Math.max(grossAmount - (discountAmount ?? 0), 0) : null;

  const apply = () => {
    if (!netAmount || !(quantityValue > 0)) return;
    onSubmit({
      discountQuantity: quantityValue,
      discountRate: rateValue,
      discountAmount: discountAmount || 0,
      netAmount,
    });
    onClose();
    setDiscountQuantity(null);
    setDiscountRate(null);
  };

  return (
    <Portal>
      <Dialog visible={open} onDismiss={onClose}>
        <Dialog.Title>{t.labels.discountCalculator}</Dialog.Title>
        <Dialog.ScrollArea style={styles.scrollArea}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
              {format(t.hardcoded.unitPricePerLiter, {
                price: (Number(productPrice) || 0).toLocaleString(),
              })}
            </Text>
            <Divider />
            <NumberField
              label={t.labels.quantity}
              placeholder={t.labels.enterLiters}
              value={discountQuantity}
              onChange={(value) => setDiscountQuantity(value)}
            />
            <NumberField
              label={t.labels.discountRate}
              placeholder={t.labels.discountPerLiter}
              value={discountRate}
              onChange={(value) => setDiscountRate(value)}
            />
            <NumberField
              label={t.labels.discountAmountTzs}
              value={discountAmount ? discountAmount : null}
              readOnly
            />
            <NumberField
              label={t.labels.amountSoldTzs}
              value={netAmount ? netAmount : null}
              readOnly
              bold
            />
          </ScrollView>
        </Dialog.ScrollArea>
        <Dialog.Actions>
          <Button onPress={onClose}>{t.buttons.cancel}</Button>
          <Button mode="contained" disabled={!netAmount || !discountQuantity} onPress={apply}>
            {t.buttons.apply}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  scrollArea: { paddingHorizontal: 0 },
  content: { paddingHorizontal: 24, paddingVertical: 12, gap: 12 },
});
