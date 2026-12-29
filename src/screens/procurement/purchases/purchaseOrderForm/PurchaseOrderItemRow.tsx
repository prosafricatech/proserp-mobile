import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import PurchaseOrderItemForm, { type LastPriceContext } from './PurchaseOrderItemForm';
import { lineUnitSymbol, type OrderItem, type OrderLineFormHandle } from './purchaseOrderFormTypes';

const tips = dictionary.tooltips;

type Props = {
  item: OrderItem;
  index: number;
  onReplace: (index: number, item: OrderItem) => void;
  onRemove: (index: number) => void;
  checked: boolean;
  lastPriceContext: LastPriceContext;
  onNotice?: (message: string) => void;
  // The row's open editor, for "Add and Submit".
  formRef?: React.Ref<OrderLineFormHandle>;
};

// Port of live-repo procurement/purchases/purchaseOrderForm/PurchaseOrderItemRow.jsx: the line
// as a card (product, quantity, price, VAT, line total) with edit and remove.
export default function PurchaseOrderItemRow({
  item,
  index,
  onReplace,
  onRemove,
  checked,
  lastPriceContext,
  onNotice,
  formRef,
}: Props) {
  const { palette } = useAppTheme();
  const [showForm, setShowForm] = useState(false);

  const vatFactor = item.vat_percentage * 0.01;
  const lineVat = item.item_vat ? item.item_vat : item.rate * vatFactor;
  const lineTotal = item.amount ? item.amount : item.rate * item.quantity * (1 + vatFactor);

  if (showForm) {
    return (
      <PurchaseOrderItemForm
        item={item}
        checked={checked}
        lastPriceContext={lastPriceContext}
        onNotice={onNotice}
        ref={formRef}
        onCloseEdit={() => setShowForm(false)}
        onSubmit={(edited) => {
          onReplace(index, edited);
          setShowForm(false);
        }}
      />
    );
  }

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <View style={styles.header}>
        <Text
          style={[styles.name, { color: palette.textPrimary }]}
          accessibilityHint={tips.product}
        >
          {`${index + 1}. ${item.product?.name ?? ''}`}
        </Text>
        <IconButton
          icon="pencil-outline"
          size={20}
          accessibilityLabel={tips.editItem}
          onPress={() => setShowForm(true)}
        />
        <IconButton
          icon="close-box"
          size={20}
          iconColor={palette.error}
          accessibilityLabel={tips.removeItem}
          onPress={() => onRemove(index)}
        />
      </View>
      <View style={styles.values}>
        <Value label={tips.quantity} value={`${item.quantity} ${lineUnitSymbol(item)}`} />
        <Value label={tips.price} value={item.rate.toLocaleString('en-US')} />
        <Value label={tips.vat} value={lineVat.toLocaleString('en-US')} />
        <Value label={tips.lineTotal} value={lineTotal.toLocaleString('en-US')} bold />
      </View>
    </View>
  );
}

function Value({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.value}>
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={[{ color: palette.textPrimary }, bold && styles.bold]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6 },
  header: { flexDirection: 'row', alignItems: 'center' },
  name: { flex: 1, fontFamily: fonts.semiBold },
  values: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingBottom: 6 },
  value: { minWidth: '20%', gap: 2 },
  bold: { fontFamily: fonts.semiBold },
});
