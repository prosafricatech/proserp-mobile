import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import type { InventoryTransferType } from '../../../../api/modules/procurement/inventoryTransfers/services';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';

const t = dictionary.procurementExtra.storeOps.transfers;

// Same options and order as web's Select.
const TYPE_OPTIONS: { value: InventoryTransferType; label: string }[] = [
  { value: 'external', label: t.types.external },
  { value: 'cost center change', label: t.types.costCenterChange },
  { value: 'internal', label: t.types.internal },
];

type Props = {
  value: InventoryTransferType;
  onChange: (value: InventoryTransferType) => void;
};

// Port of live-repo inventoryTransfer/InventoryTransferTypeSelector.jsx (a chip row).
export default function InventoryTransferTypeSelector({ value, onChange }: Props) {
  const { palette } = useAppTheme();
  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{t.typeLabel}</Text>
      <View style={styles.chips}>
        {TYPE_OPTIONS.map((option) => (
          <Chip
            key={option.value}
            selected={value === option.value}
            showSelectedCheck={false}
            mode={value === option.value ? 'flat' : 'outlined'}
            accessibilityLabel={`${t.typeLabel}: ${option.label}`}
            onPress={() => onChange(option.value)}
          >
            {option.label}
          </Chip>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
