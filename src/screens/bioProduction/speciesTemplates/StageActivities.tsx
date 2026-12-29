// Port of live-repo bioProduction/speciesTemplates/StageActivities.tsx: the recurring work a stage
// calls for, such as a net change every 21 days. A batch on the stage is flagged on the dashboard
// when one is late; the work is logged from Daily Records, Activities. Each activity has a name,
// how often it is due (whole days, 1 or more), the days of grace allowed, and the kinds of unit
// it applies to (none: every unit).

import React from 'react';
import { Controller, useFieldArray, type Control } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, Text } from 'react-native-paper';
import type { BioUnitType } from '../../../api/modules/bioProduction/types';
import TextField from '../../../components/form/TextField';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import BioMultiSelect from '../shared/BioMultiSelect';
import InfoHint from '../shared/InfoHint';
import { FormNumber } from '../shared/NumberField';
import { emptyActivity, type TemplateFormValues } from './speciesTemplateFormValues';

const text = dictionary.bioProduction.speciesTemplates;
const unitTypes = dictionary.bioProduction.productionUnits.types;

// Web lists the unit types in the dictionary's order.
const UNIT_TYPE_OPTIONS = (Object.keys(unitTypes) as BioUnitType[]).map((value) => ({
  value,
  label: unitTypes[value],
}));

type Props = {
  control: Control<TemplateFormValues>;
  /** The stage's place in the form's stages. */
  index: number;
};

export default function StageActivities({ control, index }: Props) {
  const { palette } = useAppTheme();
  const { fields, append, remove } = useFieldArray({
    control,
    name: `stages.${index}.activities`,
  });

  return (
    <View style={styles.section}>
      <View style={styles.headingRow}>
        <Text style={[styles.heading, { color: palette.textSecondary }]}>
          {text.labels.activities}
        </Text>
        <InfoHint text={text.help.activities} />
      </View>

      {fields.map((field, activityIndex) => (
        <View key={field.id} style={[styles.activity, { borderColor: palette.divider }]}>
          <View style={styles.nameRow}>
            <View style={styles.flex}>
              <TextField
                control={control}
                name={`stages.${index}.activities.${activityIndex}.name`}
                label={text.labels.activityName}
              />
            </View>
            <IconButton
              icon="delete-outline"
              iconColor={palette.error}
              style={styles.remove}
              accessibilityLabel={text.buttons.removeActivity}
              onPress={() => remove(activityIndex)}
            />
          </View>
          <View style={styles.pair}>
            <View style={styles.flex}>
              <FormNumber
                control={control}
                name={`stages.${index}.activities.${activityIndex}.frequency_days`}
                label={text.labels.everyDays}
                integer
              />
            </View>
            <View style={styles.flex}>
              <FormNumber
                control={control}
                name={`stages.${index}.activities.${activityIndex}.grace_days`}
                label={text.labels.graceDays}
                integer
              />
            </View>
          </View>
          <Controller
            control={control}
            name={`stages.${index}.activities.${activityIndex}.unit_types`}
            render={({ field: typeField }) => (
              <BioMultiSelect
                label={text.labels.appliesTo}
                options={UNIT_TYPE_OPTIONS}
                value={typeField.value ?? []}
                onChange={(value) => typeField.onChange(value as BioUnitType[])}
                helperText={(typeField.value ?? []).length === 0 ? text.labels.allUnits : undefined}
              />
            )}
          />
        </View>
      ))}

      <Button icon="plus" compact style={styles.add} onPress={() => append(emptyActivity())}>
        {text.buttons.addActivity}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  // Web: an overline caption.
  heading: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  activity: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  // Lines the remove button up with the field under its label.
  remove: { margin: 0, width: 44, height: 44, marginTop: 22 },
  pair: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  add: { alignSelf: 'flex-start' },
});
