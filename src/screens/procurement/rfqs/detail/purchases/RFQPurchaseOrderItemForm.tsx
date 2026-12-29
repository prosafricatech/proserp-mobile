import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Checkbox, Chip, IconButton, Text, TextInput } from 'react-native-paper';
import type { RFQ } from '../../../../../api/modules/procurement/rfqs/types';
import NumberInput from '../../../../../components/form/NumberInput';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { commaNumber, plainNumber } from '../../rfqShared';

const t = dictionary.procurement.forms.rfqs;
const tips = dictionary.tooltips;

// One awarded line (web poItem built by RFQDetail.handleAward).
export type PurchaseOrderLine = {
  rfq_response_item_id: number;
  product?: { id: number; name?: string; item_name?: string };
  product_id?: number;
  measurement_unit_id?: number;
  quantity: number;
  rate: number;
  vat_percentage: number;
  product_name?: string;
  measurement_unit?: { symbol?: string };
  unit_symbol?: string;
};

type Props = {
  index: number;
  item: PurchaseOrderLine;
  onChange: (patch: Partial<PurchaseOrderLine>) => void;
  onRemove: () => void;
  totalItems: number;
  rfqDetails?: RFQ;
};

// Port of live-repo procurement/rfqs/detail/purchases/RFQPurchaseOrderItemForm.tsx: only the
// quantity is editable; the rate and VAT come from the supplier's quote.
export default function RFQPurchaseOrderItemForm({
  index,
  item,
  onChange,
  onRemove,
  totalItems,
  rfqDetails,
}: Props) {
  const { palette } = useAppTheme();
  const productName =
    item.product?.item_name || item.product?.name || item.product_name || t.response.itemFallback;
  // WEB-QUIRK: handleAward does not copy the unit onto the line, so this chip stays hidden.
  const unitSymbol = item.measurement_unit?.symbol || item.unit_symbol || '';
  const quantity = Number(item.quantity) || 0;
  const rate = Number(item.rate) || 0;
  const amount = quantity * rate;
  const rfqItem = rfqDetails?.items?.find((candidate) => candidate.product?.id === item.product_id);
  const rfqQuantity = rfqItem?.quantity || 0;

  return (
    <View style={[styles.row, { borderColor: palette.divider }]}>
      <View style={styles.header}>
        <Text style={[styles.index, { color: palette.textSecondary }]}>{`${index + 1}.`}</Text>
        <View style={styles.flex}>
          <Text
            style={[styles.name, { color: palette.textPrimary }]}
            accessibilityHint={tips.product}
          >
            {productName}
          </Text>
          <View style={styles.chips}>
            <Chip compact mode="outlined" textStyle={styles.chipText}>
              {format(t.purchaseOrder.item.rfqQty, { quantity: rfqQuantity })}
            </Chip>
            {unitSymbol ? (
              <Chip
                compact
                mode="outlined"
                style={{ borderColor: palette.info }}
                textStyle={[styles.chipText, { color: palette.info }]}
              >
                {unitSymbol}
              </Chip>
            ) : null}
          </View>
        </View>
        {totalItems > 1 ? (
          <IconButton
            icon="close-box"
            size={20}
            iconColor={palette.error}
            accessibilityLabel={tips.removeItem}
            onPress={onRemove}
          />
        ) : null}
      </View>

      <View style={styles.pair}>
        <NumberInput
          label={t.common.quantity}
          value={quantity}
          blankZero
          onChange={(value) => onChange({ quantity: value ?? 0 })}
        />
        <View style={styles.flex}>
          <Checkbox.Item
            label={t.purchaseOrder.item.vat}
            status={(item.vat_percentage || 0) > 0 ? 'checked' : 'unchecked'}
            disabled
            mode="android"
            position="leading"
            style={styles.checkbox}
          />
        </View>
      </View>

      <View style={styles.pair}>
        <TextInput
          mode="outlined"
          dense
          label={t.common.rate}
          value={commaNumber(rate)}
          editable={false}
          outlineStyle={styles.outline}
          outlineColor={palette.divider}
          style={[styles.flex, { backgroundColor: palette.paper }]}
        />
        <TextInput
          mode="outlined"
          dense
          label={t.common.amount}
          value={plainNumber(amount)}
          editable={false}
          outlineStyle={styles.outline}
          outlineColor={palette.divider}
          style={[styles.flex, { backgroundColor: palette.paper }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderBottomWidth: 1, paddingVertical: 10, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  index: { width: 24, paddingTop: 1 },
  flex: { flex: 1 },
  name: { fontFamily: fonts.medium },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  chipText: { fontSize: 11 },
  pair: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkbox: { paddingHorizontal: 0, paddingVertical: 0 },
  outline: { borderRadius: 10 },
});
