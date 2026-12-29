import React from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';

type Props = {
  label: string;
  options: SelectOption[];
  value: string;
  error?: string;
  onChange: (option: SelectOption | null) => void;
};

// Single select with web Autocomplete's clear button (StoreSelector / ProductSelect): picking
// an option calls onChange(option), the clear button calls onChange(null).
export default function ClearableSelect({ label, options, value, error, onChange }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <SelectInput
          label={label}
          options={options}
          value={value}
          error={error}
          onChange={(option) => onChange(option)}
        />
      </View>
      {value ? (
        <IconButton
          icon="close"
          accessibilityLabel={dictionary.procurementExtra.stores.form.clearSelection}
          onPress={() => onChange(null)}
          style={styles.clear}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1 },
  clear: { marginTop: 26 },
});
