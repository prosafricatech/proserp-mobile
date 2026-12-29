import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Checkbox, IconButton, Text, TextInput } from 'react-native-paper';
import type { RFQItem } from '../../../../../api/modules/procurement/rfqs/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import NumberInput from '../../../../../components/form/NumberInput';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { commaNumber } from '../../rfqShared';

const t = dictionary.procurement.forms.rfqs;
const tips = dictionary.tooltips;

// One quoted line of the response form (web ResponseItem).
export type ResponseLine = {
  key: string;
  rfq_item_id: number;
  rfq_item?: RFQItem;
  quantity: number;
  rate: number;
  vat_percentage: number;
  remarks?: string;
  // ISO string (web keeps a dayjs value and sends toISOString()).
  delivery_date: string | null;
  isRemoved: boolean;
  // Order of removal, so the "Removed Items" list keeps web's order.
  removedAt?: number;
};

type Props = {
  index: number;
  item: ResponseLine;
  onUpdate: (patch: Partial<ResponseLine>) => void;
  onRemove: () => void;
  isLastItem: boolean;
};

// Port of live-repo procurement/rfqs/listItem/form/RFQResponseItemRow.tsx.
export default function RFQResponseItemRow({ index, item, onUpdate, onRemove, isLastItem }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const rfqItem = item.rfq_item;

  // Web keeps the checkbox in its own state and re-syncs it whenever the line's VAT changes.
  const [vatChecked, setVatChecked] = useState(item.vat_percentage > 0);
  const [syncedVat, setSyncedVat] = useState(item.vat_percentage);
  if (item.vat_percentage !== syncedVat) {
    setSyncedVat(item.vat_percentage);
    setVatChecked(item.vat_percentage > 0);
  }

  const vatFactor = (item.vat_percentage || 0) * 0.01;
  const amount = (Number(item.quantity) || 0) * (Number(item.rate) || 0) * (1 + vatFactor);
  const vatInclusive =
    vatFactor > 0
      ? Math.round((Number(item.rate) || 0) * (1 + vatFactor) * 100000) / 100000
      : Number(item.rate) || 0;

  const toggleVat = (checked: boolean) => {
    setVatChecked(checked);
    onUpdate({
      vat_percentage: checked
        ? Number(authOrganization?.organization.settings?.vat_percentage ?? 0)
        : 0,
    });
  };

  return (
    <View style={[styles.row, { borderColor: palette.divider }]}>
      <View style={styles.header}>
        <Text style={[styles.index, { color: palette.textSecondary }]}>{`${index + 1}.`}</Text>
        <View style={styles.flex}>
          <Text
            style={[styles.name, { color: palette.textPrimary }]}
            accessibilityHint={tips.productName}
          >
            {rfqItem?.product?.name || rfqItem?.product?.item_name || t.response.itemFallback}
          </Text>
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {format(t.response.required, {
              quantity: rfqItem?.quantity || 0,
              unit: rfqItem?.measurement_unit?.symbol || '',
            })}
          </Text>
        </View>
        {!isLastItem ? (
          <IconButton
            icon="delete-outline"
            size={20}
            iconColor={palette.error}
            accessibilityLabel={t.response.item.removeThis}
            onPress={onRemove}
          />
        ) : null}
      </View>

      <View style={styles.pair}>
        <NumberInput
          label={t.common.quantity}
          value={item.quantity}
          blankZero
          onChange={(value) => onUpdate({ quantity: value ?? 0 })}
        />
        <NumberInput
          label={t.common.rate}
          value={item.rate}
          blankZero
          onChange={(value) => onUpdate({ rate: value ?? 0 })}
        />
      </View>

      <View style={styles.pair}>
        <View style={styles.flex}>
          <Checkbox.Item
            label={t.response.item.vat}
            status={vatChecked ? 'checked' : 'unchecked'}
            onPress={() => toggleVat(!vatChecked)}
            mode="android"
            position="leading"
            style={styles.checkbox}
          />
        </View>
        {vatFactor > 0 ? (
          <NumberInput
            label={t.response.item.priceVatInclusive}
            value={vatInclusive}
            blankZero
            onChange={(value) => onUpdate({ rate: (value ?? 0) / (1 + vatFactor) })}
          />
        ) : null}
      </View>

      <TextInput
        mode="outlined"
        dense
        label={t.common.amount}
        value={commaNumber(amount)}
        editable={false}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        style={{ backgroundColor: palette.paper }}
      />

      <DateTimeInput
        label={t.response.item.deliveryDate}
        value={item.delivery_date}
        withTime={false}
        onChange={(value) => onUpdate({ delivery_date: value })}
      />

      <TextInput
        mode="outlined"
        label={t.common.remarks}
        value={item.remarks ?? ''}
        multiline
        numberOfLines={2}
        onChangeText={(remarks) => onUpdate({ remarks })}
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        style={{ backgroundColor: palette.paper }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderTopWidth: 1, paddingTop: 10, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  index: { width: 24, paddingTop: 1 },
  flex: { flex: 1 },
  name: { fontFamily: fonts.semiBold },
  pair: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  checkbox: { paddingHorizontal: 0, paddingVertical: 0 },
  outline: { borderRadius: 10 },
});
