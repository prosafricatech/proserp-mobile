import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import type { ProductOption } from '../../../../api/modules/processApproval/requisitions/services';
import type { RFQItem } from '../../../../api/modules/procurement/rfqs/types';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import RFQItemForm from './RFQItemForm';

const tips = dictionary.tooltips;
const extra = dictionary.procurementExtra.rfqs;

type Props = {
  products: ProductOption[];
  items: RFQItem[];
  item: RFQItem;
  index: number;
  onChange: (item: RFQItem) => void;
  onRemove: () => void;
};

// Port of live-repo procurement/rfqs/form/RFQItemRow.tsx: one added line, editable in place.
export default function RFQItemRow({ products, items, item, index, onChange, onRemove }: Props) {
  const { palette } = useAppTheme();
  const [showForm, setShowForm] = useState(false);

  if (showForm) {
    return (
      <RFQItemForm
        products={products}
        items={items}
        item={item}
        index={index}
        onClose={() => setShowForm(false)}
        onSave={(updated) => {
          onChange({ ...item, ...updated });
          setShowForm(false);
        }}
      />
    );
  }

  const unit = item.unit_symbol || item.measurement_unit?.symbol || '';

  return (
    <View style={[styles.row, { borderColor: palette.divider }]}>
      <Text style={[styles.index, { color: palette.textSecondary }]}>{`${index + 1}.`}</Text>
      <View style={styles.body}>
        <Text
          style={[styles.name, { color: palette.textPrimary }]}
          accessibilityHint={tips.productName}
        >
          {item.product?.name || extra.detail.notAvailable}
        </Text>
        <View style={styles.figures}>
          <Text style={{ color: palette.textPrimary }} accessibilityHint={tips.quantity}>
            {item.quantity?.toLocaleString() || 0}
          </Text>
          <Text style={{ color: palette.textPrimary }} accessibilityHint={tips.unit}>
            {unit}
          </Text>
        </View>
        <Text
          variant="bodySmall"
          numberOfLines={1}
          style={{ color: palette.textSecondary }}
          accessibilityHint={tips.remarks}
        >
          {item.remarks || '-'}
        </Text>
      </View>
      <IconButton
        icon="pencil-outline"
        size={18}
        accessibilityLabel={tips.editItem}
        onPress={() => setShowForm(true)}
      />
      <IconButton
        icon="delete-outline"
        size={18}
        iconColor={palette.error}
        accessibilityLabel={tips.removeItem}
        onPress={onRemove}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingVertical: 6,
    gap: 4,
  },
  index: { width: 28 },
  body: { flex: 1, gap: 2 },
  name: { fontFamily: fonts.semiBold },
  figures: { flexDirection: 'row', gap: 6 },
});
