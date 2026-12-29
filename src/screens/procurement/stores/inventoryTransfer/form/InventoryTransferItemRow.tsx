import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, IconButton, Text } from 'react-native-paper';
import type { ProductOption } from '../../../../../api/modules/processApproval/requisitions/services';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import InventoryTransferItemForm, {
  type TransferItemFormHandle,
} from './InventoryTransferItemForm';
import type { TransferLine } from './transferLine';

// Port of live-repo inventoryTransfer/form/InventoryTransferItemRow.jsx.

type Props = {
  line: TransferLine;
  index: number;
  lines: TransferLine[];
  products: ProductOption[];
  storeId: number;
  sourceCostCenterId: string | null;
  onSave: (line: TransferLine, index: number) => void;
  onRemove: (index: number) => void;
  // Registers the open editor with the transfer form ("Add and Submit", unsaved warning).
  formRef: (handle: TransferItemFormHandle | null) => void;
};

export default function InventoryTransferItemRow({
  line,
  index,
  lines,
  products,
  storeId,
  sourceCostCenterId,
  onSave,
  onRemove,
  formRef,
}: Props) {
  const { palette } = useAppTheme();
  const [editing, setEditing] = useState(false);

  return (
    <View>
      <Divider />
      {!editing ? (
        <View style={styles.row}>
          <Text style={[styles.index, { color: palette.textSecondary }]}>{index + 1}.</Text>
          <View style={styles.body}>
            <Text
              style={[styles.product, { color: palette.textPrimary }]}
              accessibilityLabel={`${dictionary.tooltips.product}: ${line.product.name}`}
            >
              {line.product.name}
            </Text>
            <Text
              style={{ color: palette.textSecondary }}
              accessibilityLabel={`${dictionary.tooltips.quantity}: ${line.quantity}`}
            >
              {line.quantity} {line.unit_symbol ? line.unit_symbol : line.measurement_unit?.symbol}
            </Text>
          </View>
          <IconButton
            icon="pencil-outline"
            size={20}
            accessibilityLabel={dictionary.tooltips.editItem}
            onPress={() => setEditing(true)}
          />
          <IconButton
            icon="close-box"
            size={20}
            iconColor={palette.error}
            accessibilityLabel={dictionary.tooltips.removeItem}
            onPress={() => onRemove(index)}
          />
        </View>
      ) : (
        // WEB-QUIRK: rows are not given the transfer date (see InventoryTransferItemForm).
        <InventoryTransferItemForm
          ref={formRef}
          item={line}
          index={index}
          lines={lines}
          products={products}
          storeId={storeId}
          sourceCostCenterId={sourceCostCenterId}
          onSave={onSave}
          onCloseEdit={() => setEditing(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 8 },
  index: { width: 28, fontFamily: fonts.semiBold },
  body: { flex: 1, gap: 2 },
  product: { fontFamily: fonts.semiBold },
});
