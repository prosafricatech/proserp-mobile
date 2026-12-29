// Port of live-repo production/batches/form/OutputsItemForm2.jsx: the output of a "Use BOM"
// batch, under the BOM picker. The BOM's product and expected quantity, then the store, the
// produced quantity and remarks. The output is made at the first change (the BOM's quantity, 100%
// of the value) and dropped when the produced quantity is emptied. Its errors show when closing
// or once a quantity is set; WEB-QUIRK: they do not stop the save.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type {
  BatchOutput,
  BillOfMaterialDetail,
  ProductionBatchSubmitType,
  WorkCenter,
} from '../../../../api/modules/manufacturing/types';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { storeSelectOptions, workCenterStoreChoices } from './batchForm';
import NumberField from './fields/NumberField';
import PickerField from './fields/PickerField';
import TextValueField from './fields/TextValueField';

const t = dictionary.manufacturing.batches;
const v = t.validation;
const tips = dictionary.tooltips;

type Props = {
  bom: BillOfMaterialDetail;
  output: BatchOutput | undefined;
  /** The store picked for the output, kept when the output is dropped (web selected_store_id). */
  selectedStoreId: number | null;
  submitType: ProductionBatchSubmitType;
  workCenter: WorkCenter;
  onStoreChange: (storeId: number | null) => void;
  onQuantityChange: (quantity: number | null) => void;
  onRemarksChange: (remarks: string) => void;
};

export default function BomOutputForm({
  bom,
  output,
  selectedStoreId,
  submitType,
  workCenter,
  onStoreChange,
  onQuantityChange,
  onRemarksChange,
}: Props) {
  const { palette } = useAppTheme();
  const quantity = output?.quantity ?? null;
  const storeId = output?.store_id ?? selectedStoreId;
  const symbol = bom.measurement_unit?.symbol ?? '';

  // Web checks the produced quantity and the store when closing or once a quantity is set.
  const showErrors = submitType === 'close' || (quantity ?? 0) > 0;

  return (
    <View style={[styles.box, { borderColor: palette.divider }]}>
      <View style={styles.facts}>
        <View style={styles.grow}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>{tips.product}</Text>
          <Text style={[styles.value, { color: palette.textPrimary }]}>{bom.product?.name}</Text>
        </View>
        <View>
          <Text style={[styles.label, { color: palette.textSecondary }]}>
            {tips.expectedProducedQuantity}
          </Text>
          <Text style={[styles.value, { color: palette.textPrimary }]}>
            {`${symbol} ${bom.quantity}`.trim()}
          </Text>
        </View>
      </View>

      <PickerField
        label={t.labels.store}
        options={storeSelectOptions(workCenterStoreChoices(workCenter))}
        value={storeId ? String(storeId) : ''}
        error={showErrors && !storeId ? v.storeRequired : undefined}
        clearable
        onChange={(option) => onStoreChange(option ? Number(option.value) : null)}
      />

      <NumberField
        label={t.labels.producedQuantity}
        value={quantity}
        suffix={symbol}
        error={showErrors && !quantity ? v.producedQuantityRequired : undefined}
        onChange={onQuantityChange}
      />

      <TextValueField
        label={t.labels.remarks}
        value={output?.remarks ?? ''}
        onChange={onRemarksChange}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8, borderWidth: 1, borderRadius: 10, padding: 10 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  grow: { flex: 1, minWidth: 140 },
  label: { fontSize: 12 },
  value: { fontFamily: fonts.semiBold, fontSize: 15 },
});
