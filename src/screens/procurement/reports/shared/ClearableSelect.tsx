import React from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';

const t = dictionary.procurementExtra.consumptionsReports.common;

// A single-choice SelectInput with the clear (×) button web's MUI Autocomplete shows, for the
// optional pickers of the consumption form and the procurement reports.
export default function ClearableSelect({
  label,
  options,
  value,
  onChange,
  error,
  clearable = true,
}: {
  label: string;
  options: SelectOption[];
  value: string;
  onChange: (option: SelectOption | null) => void;
  error?: string;
  clearable?: boolean;
}) {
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
      {clearable && value ? (
        <IconButton
          icon="close-circle-outline"
          accessibilityLabel={t.clear}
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
  clear: { marginTop: 22 },
});
