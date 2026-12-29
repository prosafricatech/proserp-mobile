import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, IconButton, Text } from 'react-native-paper';
import type { ProformaItem } from '../../../../api/modules/pos/proformas/types';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import ProductThumbnail from '../ProductThumbnail';
import ProformaItemForm, { type ProformaItemFormHandle } from './ProformaItemForm';

const tips = dictionary.tooltips;

type Props = {
  item: ProformaItem;
  index: number;
  // Passed through to the row's item form (it renders inside the proforma form's Portal).
  salesOutletId?: number | string;
  vatPercentage: number;
  onReplace: (index: number, item: ProformaItem) => void;
  onRemove: (index: number) => void;
  onNotice: (message: string) => void;
  // Registers the open editor with the proforma form ("Add and Submit").
  formRef: (handle: ProformaItemFormHandle | null) => void;
};

// Port of live-repo pos/proformaInvoices/form/ProformaItemRow.tsx: one line with its photo,
// quantity, price, VAT and line total (web shows the labels as tooltips), and Edit (opens the
// item form in place) / Remove.
export default function ProformaItemRow({
  item,
  index,
  salesOutletId,
  vatPercentage,
  onReplace,
  onRemove,
  onNotice,
  formRef,
}: Props) {
  const { palette } = useAppTheme();
  const [showForm, setShowForm] = useState(false);
  const product = item.product;
  const vatFactor = vatPercentage * 0.01;
  const thumbnail = product?.main_photo?.full_path || product?.thumbnail;
  const unit = item.unit_symbol || item.measurement_unit?.symbol || product?.unit_symbol || '';
  const vatAmount = product?.vat_exempted ? 0 : item.rate * vatFactor;
  const lineTotal = item.quantity * item.rate * (1 + (product?.vat_exempted ? 0 : vatFactor));

  if (showForm) {
    return (
      <View>
        <Divider />
        <ProformaItemForm
          ref={formRef}
          item={item}
          salesOutletId={salesOutletId}
          vatPercentage={vatPercentage}
          onNotice={onNotice}
          onCloseEdit={() => setShowForm(false)}
          onSubmit={(edited) => {
            onReplace(index, edited);
            setShowForm(false);
          }}
        />
      </View>
    );
  }

  return (
    <View>
      <Divider />
      <View style={styles.row}>
        <Text style={[styles.index, { color: palette.textPrimary }]}>{`${index + 1}.`}</Text>
        <ProductThumbnail uri={thumbnail} name={product?.name} />
        <View style={styles.flex}>
          <Text
            accessibilityHint={tips.product}
            style={[styles.product, { color: palette.textPrimary }]}
          >
            {product?.name}
            {/* Web prints empty brackets when the product has no description. */}
            {product?.description ? (
              <Text style={styles.productDescription}>{` (${product.description})`}</Text>
            ) : null}
          </Text>
          {item.description ? (
            <Text accessibilityHint={tips.description} style={{ color: palette.textSecondary }}>
              {item.description}
            </Text>
          ) : null}
        </View>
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
        <Value
          label={tips.quantity}
          value={`${item.quantity.toLocaleString('en-US')} ${unit}`.trim()}
        />
        <Value label={tips.price} value={item.rate.toLocaleString('en-US')} />
        {vatFactor > 0 ? (
          <Value label={tips.vat} value={vatAmount.toLocaleString('en-US')} />
        ) : null}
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 8 },
  index: { minWidth: 20, fontFamily: fonts.medium },
  flex: { flex: 1, gap: 2 },
  product: { fontFamily: fonts.semiBold, fontSize: 14 },
  productDescription: { color: '#888', fontStyle: 'italic' },
  values: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingLeft: 28,
    paddingBottom: 8,
  },
  value: { minWidth: '20%', gap: 2 },
  bold: { fontFamily: fonts.semiBold },
});
