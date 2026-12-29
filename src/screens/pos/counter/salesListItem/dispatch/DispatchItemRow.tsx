import React from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, IconButton, ProgressBar, Text, TextInput } from 'react-native-paper';
import { SelectInput, type SelectOption } from '../../../../../components/form/SelectField';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

const labels = dictionary.pos.forms.counter.dispatch.labels;
const tips = dictionary.tooltips;
const x = dictionary.posExtra.deliveries;

type Props = {
  index: number;
  productName: string;
  // Web tooltip of the product name (Product / Dispatched Product).
  productTooltip: string;
  undispatched: string;
  storeOptions: SelectOption[];
  storeId: number | null | undefined;
  storeError?: string;
  isRetrieving: boolean;
  availableBalance: string;
  unitSymbol: string;
  quantityText: string;
  quantityError?: string;
  canRemove: boolean;
  onStoreChange: (storeId: number) => void;
  onQuantityChange: (text: string) => void;
  onRemove: () => void;
};

// One item row of live-repo SalesDispatchItemForm / SalesEditDispatchItemForm, as a card:
// product and undispatched quantity, the row's store, its available balance and the quantity
// to dispatch.
export default function DispatchItemRow({
  index,
  productName,
  productTooltip,
  undispatched,
  storeOptions,
  storeId,
  storeError,
  isRetrieving,
  availableBalance,
  unitSymbol,
  quantityText,
  quantityError,
  canRemove,
  onStoreChange,
  onQuantityChange,
  onRemove,
}: Props) {
  const { palette } = useAppTheme();

  return (
    <View style={[styles.row, { borderColor: palette.divider }]}>
      <View style={styles.titleLine}>
        <Text style={[styles.serial, { color: palette.textSecondary }]}>{`${index + 1}.`}</Text>
        <Text
          style={[styles.product, { color: palette.textPrimary }]}
          accessibilityLabel={`${productTooltip}: ${productName}`}
        >
          {productName}
        </Text>
        {canRemove ? (
          <IconButton
            icon="close-circle-outline"
            size={20}
            iconColor={palette.error}
            accessibilityLabel={tips.removeItem2}
            onPress={onRemove}
          />
        ) : null}
      </View>
      <Text style={{ color: palette.textSecondary }}>
        {`${tips.undispatchedQuantity}: ${undispatched}`}
      </Text>

      <SelectInput
        label={x.dispatchForm.store}
        options={storeOptions}
        value={storeId ? String(storeId) : ''}
        error={storeError}
        onChange={(option) => onStoreChange(Number(option.value))}
      />

      <View style={styles.pair}>
        <View style={styles.flex}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>
            {labels.availableBalance}
          </Text>
          {isRetrieving ? (
            <ProgressBar indeterminate color={palette.primary} style={styles.progress} />
          ) : (
            <TextInput
              mode="outlined"
              value={availableBalance}
              editable={false}
              accessibilityLabel={labels.availableBalance}
              outlineStyle={styles.outline}
              outlineColor={palette.divider}
              textColor={palette.textPrimary}
              style={{ backgroundColor: palette.background }}
              right={unitSymbol ? <TextInput.Affix text={unitSymbol} /> : undefined}
            />
          )}
        </View>
        <View style={styles.flex}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>
            {labels.dispatchQuantity}
          </Text>
          <TextInput
            mode="outlined"
            value={quantityText}
            keyboardType="decimal-pad"
            accessibilityLabel={labels.dispatchQuantity}
            error={!!quantityError}
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            activeOutlineColor={palette.primary}
            textColor={palette.textPrimary}
            style={{ backgroundColor: palette.paper }}
            onChangeText={onQuantityChange}
          />
        </View>
      </View>
      <HelperText type="error" visible={!!quantityError} style={styles.helper}>
        {quantityError}
      </HelperText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderTopWidth: 1, paddingTop: 8, gap: 4 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40 },
  serial: { fontFamily: fonts.medium },
  product: { flex: 1, fontFamily: fonts.semiBold, fontSize: 15 },
  pair: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  progress: { marginTop: 24 },
  helper: { marginTop: -4 },
});
