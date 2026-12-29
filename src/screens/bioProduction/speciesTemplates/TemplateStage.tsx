// One stage of live-repo bioProduction/speciesTemplates/SpeciesTemplateForm.tsx (the stages
// fields.map): its name and purpose, buttons to move it up or down or remove it (not the only
// stage), its duration, entry and target weights (in the template's unit) and normal mortality;
// for a bearer stage its useful life and, for those who may see money, the value per head at the
// end, with the depreciation note; then its recurring activities.

import React from 'react';
import { Controller, useWatch, type Control } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import TextField from '../../../components/form/TextField';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import BioSelect from '../shared/BioSelect';
import InfoHint from '../shared/InfoHint';
import { FormNumber } from '../shared/NumberField';
import { withUnit, type WeightUnit } from '../shared/weightUnit';
import StageActivities from './StageActivities';
import type { TemplateFormValues } from './speciesTemplateFormValues';

const text = dictionary.bioProduction.speciesTemplates;

const PURPOSES = [
  { value: 'consumable', label: text.purposes.consumable },
  { value: 'bearer', label: text.purposes.bearer },
];

type Props = {
  control: Control<TemplateFormValues>;
  index: number;
  /** How many stages the template has (the last cannot move down; the only one stays). */
  count: number;
  weightUnit: WeightUnit;
  /** Whether the user may see money (the value per head at the end). */
  finance: boolean;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
};

export default function TemplateStage({
  control,
  index,
  count,
  weightUnit,
  finance,
  onMove,
  onRemove,
}: Props) {
  const { palette } = useAppTheme();
  const purpose = useWatch({ control, name: `stages.${index}.purpose` });
  const bearer = purpose === 'bearer';

  return (
    <View style={[styles.card, { borderColor: palette.divider }]}>
      <View style={styles.nameRow}>
        <View style={styles.flex}>
          <TextField
            control={control}
            name={`stages.${index}.name`}
            label={`${text.labels.stageName} ${index + 1}`}
          />
        </View>
        <View style={styles.buttons}>
          <IconButton
            icon="arrow-up"
            style={styles.button}
            disabled={index === 0}
            accessibilityLabel={text.buttons.moveUp}
            onPress={() => onMove(index, index - 1)}
          />
          <IconButton
            icon="arrow-down"
            style={styles.button}
            disabled={index === count - 1}
            accessibilityLabel={text.buttons.moveDown}
            onPress={() => onMove(index, index + 1)}
          />
          <IconButton
            icon="delete-outline"
            iconColor={palette.error}
            style={styles.button}
            disabled={count === 1}
            accessibilityLabel={text.buttons.removeStage}
            onPress={() => onRemove(index)}
          />
        </View>
      </View>

      <Controller
        control={control}
        name={`stages.${index}.purpose`}
        render={({ field }) => (
          <BioSelect
            required
            label={text.labels.purpose}
            options={PURPOSES}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />

      {/* Web's order, two to a row as on a narrow web screen. */}
      <View style={styles.pair}>
        <View style={styles.flex}>
          <FormNumber
            control={control}
            name={`stages.${index}.expected_duration_days`}
            label={text.labels.durationDays}
          />
        </View>
        <View style={styles.flex}>
          <FormNumber
            control={control}
            name={`stages.${index}.entry_weight_g`}
            label={withUnit(text.labels.entryWeight, weightUnit)}
          />
        </View>
      </View>
      <View style={styles.pair}>
        <View style={styles.flex}>
          <FormNumber
            control={control}
            name={`stages.${index}.target_weight_g`}
            label={withUnit(text.labels.targetWeight, weightUnit)}
          />
        </View>
        <View style={styles.flex}>
          <FormNumber
            control={control}
            name={`stages.${index}.normal_mortality_pct`}
            label={text.labels.normalMortality}
          />
        </View>
      </View>

      {bearer ? (
        <>
          <View style={styles.pair}>
            <View style={styles.flex}>
              {/* Web: a number box stepping whole days. */}
              <FormNumber
                control={control}
                name={`stages.${index}.useful_life_days`}
                label={text.labels.usefulLife}
                integer
              />
            </View>
            {finance ? (
              <View style={styles.flex}>
                <FormNumber
                  control={control}
                  name={`stages.${index}.salvage_value_per_head`}
                  label={text.labels.salvageValue}
                />
              </View>
            ) : null}
          </View>
          <View style={styles.headingRow}>
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {text.labels.depreciation}
            </Text>
            <InfoHint text={text.help.depreciation} />
          </View>
        </>
      ) : null}

      <StageActivities control={control} index={index} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  // Lines the buttons up with the name box under its label.
  buttons: { flexDirection: 'row', marginTop: 22 },
  button: { margin: 0, width: 44, height: 44 },
  pair: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
