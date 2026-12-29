import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, Text, TextInput } from 'react-native-paper';
import NumberInput from '../../../../components/form/NumberInput';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import type { ReceiveItem, ReceiveOrderItem } from './receiveMath';

const t = dictionary.procurement.forms.purchases.receive.itemsTab;
const tips = dictionary.tooltips;

type Props = {
  // The listed PO lines (web itemsState) and the form items at the same index.
  rows: ReceiveOrderItem[];
  items: ReceiveItem[];
  quantityErrors: (string | undefined)[];
  canReset: boolean;
  remarks: string | undefined;
  onQuantityChange: (index: number, quantity: number | null) => void;
  onIdentificationChange: (index: number, unit: number, value: string) => void;
  onRemoveItem: (index: number) => void;
  onResetItems: () => void;
  onAutofillQuantities: () => void;
  onClearQuantities: () => void;
  onRemarksChange: (remarks: string) => void;
};

// Port of live-repo purchases/listItem/receive/receiveFormTabs/ItemsTab.jsx: a card per line
// instead of the table row.
export default function ItemsTab({
  rows,
  items,
  quantityErrors,
  canReset,
  remarks,
  onQuantityChange,
  onIdentificationChange,
  onRemoveItem,
  onResetItems,
  onAutofillQuantities,
  onClearQuantities,
  onRemarksChange,
}: Props) {
  const { palette } = useAppTheme();

  return (
    <View style={styles.container}>
      <View style={styles.buttons}>
        <Button
          mode="outlined"
          compact
          accessibilityHint={tips.fillEveryItemWithItsFull}
          onPress={onAutofillQuantities}
        >
          {t.buttons.autofillAll}
        </Button>
        <Button
          mode="outlined"
          compact
          textColor={palette.secondary}
          accessibilityHint={tips.setEveryItemTo0Quantity}
          onPress={onClearQuantities}
        >
          {t.buttons.clearAll}
        </Button>
        {canReset ? (
          <Button mode="outlined" compact textColor={palette.secondary} onPress={onResetItems}>
            {t.buttons.resetItems}
          </Button>
        ) : null}
      </View>

      {rows.map((item, index) => {
        const quantity = items[index]?.quantity ?? null;
        const units = Math.max(0, Math.floor(quantity || 0));
        const ordered = `${item.measurement_unit?.symbol ?? ''} ${item.unreceived_quantity}`;

        return (
          <View
            key={item.id}
            style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}
          >
            <View style={styles.header}>
              <Text style={[styles.index, { color: palette.textSecondary }]}>{index + 1}.</Text>
              <Text
                style={[styles.product, { color: palette.textPrimary }]}
                accessibilityLabel={`${tips.product}: ${item.product?.name ?? ''}`}
              >
                {item.product?.name}
              </Text>
              {rows.length > 1 ? (
                <IconButton
                  icon="delete"
                  size={20}
                  iconColor={palette.error}
                  accessibilityLabel={tips.removeItem2}
                  onPress={() => onRemoveItem(index)}
                />
              ) : null}
            </View>

            <View style={styles.quantityRow}>
              <Text
                style={[styles.ordered, { color: palette.textPrimary }]}
                accessibilityLabel={`${tips.orderedQuantity}: ${ordered}`}
              >
                {ordered}
              </Text>
              <View style={styles.quantity}>
                <NumberInput
                  label={t.labels.receive}
                  value={quantity}
                  blankZero
                  error={quantityErrors[index]}
                  onChange={(value) => onQuantityChange(index, value)}
                />
              </View>
            </View>

            {item.product?.type === 'Asset' ? (
              <View style={styles.identifications}>
                <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                  {t.messages.identificationHint}
                </Text>
                <View style={styles.units}>
                  {Array.from({ length: units }).map((_, unit) => (
                    <TextInput
                      key={unit}
                      mode="outlined"
                      dense
                      label={format(t.labels.unitN, { n: unit + 1 })}
                      value={items[index]?.identifications?.[unit] ?? ''}
                      onChangeText={(value) => onIdentificationChange(index, unit, value)}
                      outlineStyle={styles.outline}
                      outlineColor={palette.divider}
                      style={[styles.unit, { backgroundColor: palette.paper }]}
                    />
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        );
      })}

      <TextInput
        mode="outlined"
        label={t.labels.remarks}
        value={remarks ?? ''}
        onChangeText={onRemarksChange}
        multiline
        numberOfLines={2}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        style={{ backgroundColor: palette.paper }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 },
  card: { borderWidth: 1, borderRadius: 12, padding: 10, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  index: { fontFamily: fonts.medium },
  product: { flex: 1, fontFamily: fonts.medium },
  quantityRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ordered: { minWidth: 72, textAlign: 'center' },
  quantity: { flex: 1, flexDirection: 'row' },
  identifications: { gap: 6 },
  units: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  unit: { width: '48%' },
  outline: { borderRadius: 10 },
});
