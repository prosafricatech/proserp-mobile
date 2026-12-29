import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, List, Text } from 'react-native-paper';
import type {
  ProductOption,
  RequisitionItem,
} from '../../../../api/modules/processApproval/requisitions/services';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { formatAmount } from './itemMath';
import ProductVendors from './ProductVendors';
import RequisitionProductItemForm from './RequisitionProductItemForm';

const t = dictionary.processApproval.form;

type Props = {
  item: RequisitionItem;
  index: number;
  products: ProductOption[];
  showVendors: boolean; // PURCHASE lines carry proposed vendors
  onChange: (item: RequisitionItem) => void;
  onRemove: () => void;
};

// Port of live-repo RequisitionProductItemRow.tsx: one added product line, editable in place.
export default function RequisitionProductItemRow({
  item,
  index,
  products,
  showVendors,
  onChange,
  onRemove,
}: Props) {
  const { palette } = useAppTheme();
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState(false);

  if (editing) {
    return (
      <RequisitionProductItemForm
        products={products}
        item={item}
        onClose={() => setEditing(false)}
        onSave={(updated) => {
          onChange({ ...updated, vendors: item.vendors });
          setEditing(false);
        }}
      />
    );
  }

  const vatFactor = (item.vat_percentage ?? 0) * 0.01;
  const lineVat = item.product_item_vat ?? (item.rate ?? 0) * vatFactor;
  const lineTotal = item.amount ?? (item.rate ?? 0) * (item.quantity ?? 0) * (1 + vatFactor);
  const unit = item.unit_symbol ?? item.measurement_unit?.symbol ?? '';
  const productName =
    item.product?.name ?? products.find((product) => product.id === item.product_id)?.name;

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <View style={styles.header}>
        <Text style={[styles.index, { color: palette.textSecondary }]}>{index + 1}.</Text>
        <View style={styles.grow}>
          <Text style={[styles.name, { color: palette.textPrimary }]}>{productName}</Text>
          {item.remarks ? (
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {item.remarks}
            </Text>
          ) : null}
        </View>
        <IconButton
          icon="pencil-outline"
          size={18}
          accessibilityLabel={t.extra.edit}
          onPress={() => setEditing(true)}
        />
        <IconButton
          icon="close"
          size={18}
          iconColor={palette.error}
          accessibilityLabel={t.extra.remove}
          onPress={onRemove}
        />
      </View>

      <View style={styles.figures}>
        <Text style={{ color: palette.textSecondary }}>
          {`${item.quantity ?? 0} ${unit} × ${formatAmount(item.rate ?? 0)}`}
        </Text>
        {lineVat ? (
          <Text style={{ color: palette.textSecondary }}>
            {`${t.extra.vat} ${formatAmount(lineVat)}`}
          </Text>
        ) : null}
        <Text style={[styles.total, { color: palette.textPrimary }]}>
          {formatAmount(lineTotal)}
        </Text>
      </View>

      {showVendors ? (
        <List.Accordion
          title={`${t.extra.vendors} (${item.vendors?.length ?? 0})`}
          expanded={expanded}
          onPress={() => setExpanded((open) => !open)}
          style={styles.accordion}
          theme={{ colors: { background: 'transparent' } }}
        >
          <ProductVendors
            vendors={item.vendors ?? []}
            onChange={(vendors) => onChange({ ...item, vendors })}
          />
        </List.Accordion>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12 },
  header: { flexDirection: 'row', alignItems: 'center' },
  index: { marginRight: 6 },
  grow: { flex: 1 },
  name: { fontFamily: fonts.semiBold },
  figures: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 4,
  },
  total: { fontFamily: fonts.semiBold },
  accordion: { paddingHorizontal: 0 },
});
