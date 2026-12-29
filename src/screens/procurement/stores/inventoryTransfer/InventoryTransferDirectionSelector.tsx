import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import type { InventoryTransferDirection } from '../../../../api/modules/procurement/inventoryTransfers/services';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';

const t = dictionary.procurementExtra.storeOps.transfers;

const DIRECTION_OPTIONS: { value: InventoryTransferDirection; label: string }[] = [
  { value: 'all', label: t.directions.all },
  { value: 'in', label: t.directions.in },
  { value: 'out', label: t.directions.out },
];

type Props = {
  value: InventoryTransferDirection | null;
  onChange: (value: InventoryTransferDirection) => void;
};

// Port of live-repo inventoryTransfer/InventoryTransferDirectionSelector.jsx (a chip row).
// No choice yet shows as "All", like web's `value || 'all'`.
export default function InventoryTransferDirectionSelector({ value, onChange }: Props) {
  const { palette } = useAppTheme();
  const current = value || 'all';
  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{t.directionLabel}</Text>
      <View style={styles.chips}>
        {DIRECTION_OPTIONS.map((option) => (
          <Chip
            key={option.value}
            selected={current === option.value}
            showSelectedCheck={false}
            mode={current === option.value ? 'flat' : 'outlined'}
            accessibilityLabel={`${t.directionLabel}: ${option.label}`}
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
