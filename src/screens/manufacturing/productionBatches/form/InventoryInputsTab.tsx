// Port of the Inventory inputs tab of live-repo production/batches/form/ProductionBatchesForm.jsx
// (manual form): the form that adds an input, the inputs added in this form, and, when editing,
// the batch's saved consumptions under "Consumptions". The consumptions are read from the latest
// batch on every render, so a deleted one goes once the batch's details have reloaded.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type {
  BatchInventoryConsumption,
  BatchInventoryInput,
  WorkCenter,
} from '../../../../api/modules/manufacturing/types';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import type { ProductionDates, TrackLineForm } from './batchForm';
import InventoryInputsItemForm from './InventoryInputsItemForm';
import { InventoryInputsItemRow, SavedConsumptionRow } from './InventoryInputsItemRow';

const t = dictionary.manufacturing.batches;

type Props = {
  workCenter: WorkCenter;
  productionDates: ProductionDates;
  /** The inputs added in this form. */
  lines: BatchInventoryInput[];
  getLines: () => BatchInventoryInput[];
  onLinesChange: (next: BatchInventoryInput[]) => void;
  /** The batch's saved consumptions (edit form). */
  consumptions: BatchInventoryConsumption[];
  trackForm: TrackLineForm;
  /** Bumped by "Submit without add": the add form starts empty again. */
  clearFormKey: number;
  /** The form's snackbar. */
  onNotice: (message: string) => void;
};

export default function InventoryInputsTab({
  workCenter,
  productionDates,
  lines,
  getLines,
  onLinesChange,
  consumptions,
  trackForm,
  clearFormKey,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();

  const replaceLine = (line: BatchInventoryInput, index: number) =>
    onLinesChange(getLines().map((current, position) => (position === index ? line : current)));
  const removeLine = (index: number) =>
    onLinesChange(getLines().filter((_, position) => position !== index));

  return (
    <View style={styles.container}>
      <InventoryInputsItemForm
        key={clearFormKey}
        index={-1}
        workCenter={workCenter}
        productionDates={productionDates}
        lines={lines}
        getLines={getLines}
        onSave={(line) => onLinesChange([...getLines(), line])}
        ref={(handle) => trackForm('inputs:add', handle)}
      />

      {lines.map((line, index) => (
        <InventoryInputsItemRow
          // Web keys the rows by position too.
          key={index}
          item={line}
          index={index}
          workCenter={workCenter}
          productionDates={productionDates}
          lines={lines}
          getLines={getLines}
          trackForm={trackForm}
          onReplace={replaceLine}
          onRemove={removeLine}
        />
      ))}

      {consumptions.length > 0 ? (
        <View style={styles.container}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>
            {t.titles.consumptions}
          </Text>
          {consumptions.map((consumption, index) => (
            <SavedConsumptionRow
              key={consumption.id}
              consumption={consumption}
              index={index}
              onNotice={onNotice}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  title: { fontFamily: fonts.bold, fontSize: 17, paddingTop: 8 },
});
