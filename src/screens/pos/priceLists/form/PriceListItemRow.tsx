import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import type { PriceListItem } from '../../../../api/modules/pos/priceLists/types';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import ProductThumbnail from '../../proformaInvoices/ProductThumbnail';
import PriceListItemForm from './PriceListItemForm';
import { localeNumber, type FormItem, type PriceListItemFormHandle } from './priceListFormItem';

const tips = dictionary.tooltips;

type Props = {
  item: FormItem;
  index: number;
  items: FormItem[];
  fuelPriceLists?: boolean;
  onUpdate: (item: PriceListItem, index: number) => void;
  onRemove: (index: number) => void;
  // Registers the row's edit form with the price list form while it is open.
  formRef: (handle: PriceListItemFormHandle | null) => void;
};

// Port of live-repo pos/priceLists/form/PriceListItemRow.tsx: one item of the list, or its
// edit form.
export default function PriceListItemRow({
  item,
  index,
  items,
  fuelPriceLists,
  onUpdate,
  onRemove,
  formRef,
}: Props) {
  const { palette } = useAppTheme();
  const [showForm, setShowForm] = useState(false);
  const product = item.product;

  if (showForm) {
    return (
      <PriceListItemForm
        ref={formRef}
        item={item}
        index={index}
        items={items}
        fuelPriceLists={fuelPriceLists}
        onSave={(saved, position) => {
          onUpdate(saved, position);
          setShowForm(false);
        }}
        onCloseEdit={() => setShowForm(false)}
      />
    );
  }

  const value = (label: string, text: string) => (
    <View style={styles.value} accessible accessibilityLabel={`${label}: ${text}`}>
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={{ color: palette.textPrimary }}>{text}</Text>
    </View>
  );

  return (
    <View style={[styles.row, { borderColor: palette.divider }]}>
      <View style={styles.head}>
        <Text style={[styles.index, { color: palette.textPrimary }]}>{`${index + 1}.`}</Text>
        <ProductThumbnail
          uri={product?.main_photo?.full_path || product?.thumbnail}
          name={product?.name}
        />
        <Text
          style={[styles.name, { color: palette.textPrimary }]}
          accessibilityLabel={`${tips.productName}: ${product?.name ?? ''}`}
        >
          {product?.name}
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
        {value(tips.unit, item.unit_symbol || item.measurement_unit?.symbol || '')}
        {value(tips.price, localeNumber(item.price))}
        {!fuelPriceLists ? value(tips.bottomCap, localeNumber(item.bottom_cap)) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderTopWidth: 1, paddingVertical: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  index: { fontFamily: fonts.semiBold, minWidth: 22 },
  name: { flex: 1, fontFamily: fonts.semiBold },
  values: { flexDirection: 'row', gap: 16, paddingLeft: 30, flexWrap: 'wrap' },
  value: { minWidth: 70 },
});
