import React from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, IconButton } from 'react-native-paper';
import { SelectInput, type SelectOption } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';

type Props<T extends FieldValues> = {
  control: Control<T>;
  name: Path<T>;
  label: string;
  options: SelectOption[];
  loading?: boolean; // web shows a LinearProgress while the options load
  clearable?: boolean; // web Autocomplete's clear (x) button
  onSelect?: (value: string) => void;
};

// react-hook-form bound SelectInput for the employee forms, with the clear button web's
// MUI Autocomplete offers (SelectField has none). An empty string means "nothing selected".
export default function EmployeeSelectField<T extends FieldValues>({
  control,
  name,
  label,
  options,
  loading,
  clearable = true,
  onSelect,
}: Props<T>) {
  if (loading) return <ActivityIndicator style={styles.loading} />;

  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange, onBlur }, fieldState: { error } }) => {
        const current = value === null || value === undefined ? '' : String(value);
        return (
          <View style={styles.row}>
            <View style={styles.flex}>
              <SelectInput
                label={label}
                options={options}
                value={current}
                error={error?.message}
                onBlur={onBlur}
                onChange={(option) => {
                  onChange(option.value);
                  onSelect?.(option.value);
                }}
              />
            </View>
            {clearable && current ? (
              <IconButton
                icon="close"
                size={18}
                style={styles.clear}
                accessibilityLabel={dictionary.hr.employees.common.clearSelection}
                onPress={() => {
                  onChange('');
                  onSelect?.('');
                }}
              />
            ) : null}
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  clear: { marginTop: 4 },
  loading: { marginVertical: 12 },
});
