// Port of live-repo production/batches/form/InventoryInputsItemForm2.jsx: the Inventory inputs
// tab of a "Use BOM" batch, a card per BOM item. Its product (the item's own or one of its
// alternatives), the quantity the produced quantity needs (red when the store holds less, the
// store's balance after it), the used quantity, the store and remarks. Picking a store looks up
// the balance as at the end date (else now) for the work center's cost center.

import React from 'react';
import type { FieldErrors } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { ProgressBar, Text } from 'react-native-paper';
import type {
  BatchInventoryInput,
  BatchOutput,
  BillOfMaterialDetail,
  WorkCenter,
} from '../../../../api/modules/manufacturing/types';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import {
  type BatchFormValues,
  scaledQuantity,
  storeSelectOptions,
  workCenterStoreChoices,
} from './batchForm';
import NumberField from './fields/NumberField';
import PickerField from './fields/PickerField';
import TextValueField from './fields/TextValueField';
import { type BomChoice, chosenItem, MAIN_CHOICE } from './useBomBatch';

const t = dictionary.manufacturing.batches;
const tips = dictionary.tooltips;

type Props = {
  bom: BillOfMaterialDetail | null;
  loading: boolean;
  lines: BatchInventoryInput[];
  output: BatchOutput | undefined;
  choices: Record<number, BomChoice>;
  retrieving: Record<number, boolean>;
  errors: FieldErrors<BatchFormValues>['inventory_inputs'];
  workCenter: WorkCenter;
  onChooseProduct: (index: number, choice: BomChoice) => void;
  onPickStore: (index: number, storeId: number | null) => void;
  onUsedQuantityChange: (index: number, quantity: number | null) => void;
  onRemarksChange: (index: number, remarks: string) => void;
};

export default function BomInputLines({
  bom,
  loading,
  lines,
  output,
  choices,
  retrieving,
  errors,
  workCenter,
  onChooseProduct,
  onPickStore,
  onUsedQuantityChange,
  onRemarksChange,
}: Props) {
  const { palette } = useAppTheme();

  if (loading) return <ProgressBar indeterminate color={palette.primary} />;
  if (!bom) return null;

  const storeOptions = storeSelectOptions(workCenterStoreChoices(workCenter));

  return (
    <View style={styles.list}>
      {bom.items.map((item, index) => {
        const line = lines[index];
        const current = chosenItem(bom, index, choices[index]);
        const symbol = current.measurement_unit?.symbol ?? '';
        const quantity = scaledQuantity(current.quantity, output);
        const availableBalance = Number(line?.available_balance);
        const isQuantityLow = availableBalance < quantity;
        const isStoreSelected = !!line?.store_id;
        // Web lists the alternatives first, then the item's own product.
        const productOptions = [
          ...(item.alternatives ?? []).map((alternative, k) => ({
            value: `alt-${k}`,
            label: alternative.product?.name ?? '',
          })),
          { value: MAIN_CHOICE, label: item.product?.name ?? '' },
        ];
        const lineErrors = errors?.[index];

        return (
          <View
            key={item.id ?? index}
            style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}
          >
            <View style={styles.top}>
              <Text
                style={[styles.index, { color: palette.textSecondary }]}
              >{`${index + 1}.`}</Text>
              <View style={styles.grow}>
                <PickerField
                  label={tips.product}
                  options={productOptions}
                  value={choices[index] ?? MAIN_CHOICE}
                  onChange={(option) => {
                    if (option) onChooseProduct(index, option.value);
                  }}
                />
              </View>
            </View>

            <View>
              <Text style={[styles.label, { color: palette.textSecondary }]}>
                {isStoreSelected
                  ? t.tooltips.quantityRequiredAvailable
                  : t.tooltips.quantityRequired}
              </Text>
              {retrieving[index] ? (
                <ProgressBar indeterminate color={palette.primary} style={styles.progress} />
              ) : (
                <Text
                  style={[
                    styles.required,
                    {
                      color:
                        availableBalance && isQuantityLow ? palette.error : palette.textPrimary,
                    },
                  ]}
                >
                  {`${quantity.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${symbol}`.trim()}
                  {availableBalance && isStoreSelected ? (
                    <Text style={[styles.caption, { color: palette.textSecondary }]}>
                      {` (${availableBalance} ${symbol})`}
                    </Text>
                  ) : null}
                </Text>
              )}
            </View>

            <NumberField
              label={t.labels.usedQuantity}
              value={line?.quantity ?? null}
              suffix={symbol}
              error={lineErrors?.quantity?.message}
              onChange={(next) => onUsedQuantityChange(index, next)}
            />

            <PickerField
              label={t.labels.store}
              options={storeOptions}
              value={line?.store_id ? String(line.store_id) : ''}
              error={lineErrors?.store_id?.message}
              clearable
              onChange={(option) => onPickStore(index, option ? Number(option.value) : null)}
            />

            <TextValueField
              label={t.labels.remarks}
              value={line?.remarks ?? ''}
              onChange={(text) => onRemarksChange(index, text)}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  card: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 8 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  index: { fontFamily: fonts.medium, minWidth: 22, marginTop: 30 },
  grow: { flex: 1 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 4 },
  progress: { marginVertical: 10 },
  required: { fontFamily: fonts.semiBold, fontSize: 15 },
  caption: { fontFamily: fonts.regular, fontSize: 12 },
});
