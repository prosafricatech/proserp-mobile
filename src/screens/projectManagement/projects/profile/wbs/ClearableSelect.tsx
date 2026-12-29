// Mobile stand-in for the clearable MUI Autocomplete of live-repo projectManagement/projects/
// profile/wbs/WBSForm.jsx and task/TasksForm.jsx (Position, Deliverable): the searchable picker
// plus a clear button while something is picked (web's "×", which hands onChange a null).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import { SelectInput, type SelectOption } from '../../../../../components/form/SelectField';
import { dictionary } from '../../../../../i18n';

const m = dictionary.projectManagement.wbs.mobile;

type Props = {
  label: string;
  options: SelectOption[];
  value: string;
  error?: string;
  onChange: (option: SelectOption | null) => void;
};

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
          style={styles.clear}
          accessibilityLabel={`${m.clear}: ${label}`}
          onPress={() => onChange(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  flex: { flex: 1 },
  // Lines the button up with the input (the field label sits above it).
  clear: { marginTop: 25 },
});
