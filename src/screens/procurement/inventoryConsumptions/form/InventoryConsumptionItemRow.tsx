import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, IconButton, Text } from 'react-native-paper';
import type { ConsumptionLine } from '../../../../api/modules/procurement/inventoryConsumptions/services';
import type { ProductOption } from '../../../../api/modules/processApproval/requisitions/services';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import InventoryConsumptionItemForm, {
  type BalanceContext,
  type ConsumptionItemFormHandle,
} from './InventoryConsumptionItemForm';

const tips = dictionary.tooltips;

// Port of live-repo inventoryConsumptions/form/InventoryConsumptionItemRow.jsx: one consumed
// line, with Edit (opens the item form in place) and Remove.
export default function InventoryConsumptionItemRow({
  item,
  index,
  items,
  products,
  balanceContext,
  onSave,
  onRemove,
  formRef,
}: {
  item: ConsumptionLine;
  index: number;
  items: ConsumptionLine[];
  products: ProductOption[];
  balanceContext: BalanceContext;
  onSave: (line: ConsumptionLine, index: number) => void;
  onRemove: (index: number) => void;
  // Registers the open editor with the consumption form ("Add and Submit", unsaved warning).
  formRef: (handle: ConsumptionItemFormHandle | null) => void;
}) {
  const { palette } = useAppTheme();
  const [showForm, setShowForm] = useState(false);
  const unit = item.unit_symbol || item.measurement_unit?.symbol || item.product.unit_symbol || '';

  return (
    <View>
      <Divider />
      {showForm ? (
        <InventoryConsumptionItemForm
          ref={formRef}
          item={item}
          index={index}
          items={items}
          products={products}
          balanceContext={balanceContext}
          onSave={onSave}
          onCloseEdit={() => setShowForm(false)}
        />
      ) : (
        <View style={styles.row}>
          <Text style={[styles.index, { color: palette.textPrimary }]}>{`${index + 1}.`}</Text>
          <View style={styles.flex}>
            <Text
              accessibilityLabel={`${tips.product}: ${item.product.name}`}
              style={[styles.product, { color: palette.textPrimary }]}
            >
              {item.product.name}
            </Text>
            {item.description ? (
              <Text
                accessibilityLabel={`${tips.description}: ${item.description}`}
                style={{ color: palette.textSecondary }}
              >
                {item.description}
              </Text>
            ) : null}
            <View style={styles.meta}>
              <Text
                accessibilityLabel={`${tips.quantity}: ${item.quantity.toLocaleString()} ${unit}`}
                style={{ color: palette.textPrimary }}
              >
                {`${item.quantity.toLocaleString()} ${unit}`}
              </Text>
              {item.ledger?.name ? (
                <Text
                  accessibilityLabel={`${tips.expenseLedger}: ${item.ledger.name}`}
                  style={[styles.ledger, { color: palette.textSecondary }]}
                >
                  {item.ledger.name}
                </Text>
              ) : null}
            </View>
          </View>
          <IconButton
            icon="pencil-outline"
            size={20}
            accessibilityLabel={tips.editItem}
            onPress={() => setShowForm(true)}
          />
          <IconButton
            icon="close-box-outline"
            size={20}
            iconColor={palette.error}
            accessibilityLabel={tips.removeItem}
            onPress={() => onRemove(index)}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 4 },
  index: { width: 28, fontFamily: fonts.medium },
  flex: { flex: 1, gap: 2 },
  product: { fontFamily: fonts.semiBold },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 },
  ledger: { flexShrink: 1 },
});
