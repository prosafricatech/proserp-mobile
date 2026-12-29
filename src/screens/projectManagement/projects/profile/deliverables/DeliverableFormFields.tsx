// Port of the fields that live-repo projectManagement/projects/profile/deliverables/
// DeliverableGroupForm.jsx and DeliverablesForm.jsx share: weight, position and read-only amount.

import React from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { HelperText, IconButton, Text, TextInput } from 'react-native-paper';
import { SelectInput } from '../../../../../components/form/SelectField';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import type { PositionOption } from '../../../shared/weights';
import { positionKey } from './deliverableFormHelpers';

const m = dictionary.projectManagement.deliverables.mobile;

// Digits with one decimal point (web sanitizes the typed text with sanitizedNumber).
const NUMBER_TEXT = /^\d*\.?\d*$/;

type WeightFieldProps<T extends FieldValues> = {
  control: Control<T>;
  name: Path<T>;
  label: string;
};

// Web's weight input: a plain text field with a "%" adornment. The form keeps the typed text;
// weightSchema turns it into a number.
export function WeightField<T extends FieldValues>({ control, name, label }: WeightFieldProps<T>) {
  const { palette } = useAppTheme();

  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => (
        <>
          <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
          <TextInput
            mode="outlined"
            outlineStyle={styles.outline}
            outlineColor={palette.divider}
            activeOutlineColor={palette.primary}
            textColor={palette.textPrimary}
            style={{ backgroundColor: palette.paper }}
            keyboardType="decimal-pad"
            accessibilityLabel={label}
            value={value === null || value === undefined ? '' : String(value)}
            error={!!error}
            onBlur={onBlur}
            onChangeText={(text) => {
              if (NUMBER_TEXT.test(text)) onChange(text);
            }}
            right={<TextInput.Affix text="%" />}
          />
          <HelperText type="error" visible={!!error}>
            {error?.message}
          </HelperText>
        </>
      )}
    />
  );
}

// Web's read-only Amount field (quantity × contract rate).
export function ReadOnlyField({ label, value }: { label: string; value: string }) {
  const { palette } = useAppTheme();

  return (
    <View style={styles.readOnly}>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <TextInput
        mode="outlined"
        outlineStyle={styles.outline}
        outlineColor={palette.divider}
        textColor={palette.textPrimary}
        style={{ backgroundColor: palette.background }}
        accessibilityLabel={label}
        value={value}
        editable={false}
      />
    </View>
  );
}

type PositionFieldProps = {
  label: string;
  options: PositionOption[];
  // The picked option; none until the user picks (web's Autocomplete starts empty, also on edit).
  value: PositionOption | null;
  onChange: (option: PositionOption | null) => void;
};

// Web's Position Autocomplete: "At the beginning" or "After …" a same-level item. Its clear
// button sets the position to none; mobile offers it once an option is picked.
export function PositionField({ label, options, value, onChange }: PositionFieldProps) {
  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <SelectInput
          label={label}
          options={options.map((option) => ({ value: positionKey(option), label: option.name }))}
          value={value ? positionKey(value) : ''}
          onChange={(picked) =>
            onChange(options.find((option) => positionKey(option) === picked.value) ?? null)
          }
        />
      </View>
      {value ? (
        <IconButton
          icon="close"
          style={styles.sideButton}
          accessibilityLabel={m.clearPosition}
          onPress={() => onChange(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  readOnly: { marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1 },
  // Lines the side button up with the input (the field label sits above it).
  sideButton: { marginTop: 25 },
});
