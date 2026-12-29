// Mobile stand-in for the shift form's single MUI Autocompletes (main ledger, other ledger,
// collection ledger, paid to, tank, product): the shared SelectInput, plus web's clear button
// (MUI's "x") where web lets the user empty the field.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import { type SelectOption, SelectInput } from '../../../../../components/form/SelectField';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

const t = dictionary.fuelStations.shifts;

type Props = {
  label: string;
  options: SelectOption[];
  /** The picked option's value, '' for none. */
  value: string;
  onChange: (option: SelectOption | null) => void;
  error?: string;
  disabled?: boolean;
  /** Show a clear button while something is picked (web Autocomplete clears to null). */
  clearable?: boolean;
  icon?: string;
};

export default function ChoiceField({
  label,
  options,
  value,
  onChange,
  error,
  disabled,
  clearable = false,
  icon,
}: Props) {
  const { palette } = useAppTheme();
  const canClear = clearable && !!value && !disabled;

  return (
    <View style={styles.row}>
      <View style={styles.grow}>
        <SelectInput
          label={label}
          icon={icon}
          options={options}
          value={value}
          error={error}
          disabled={disabled}
          onChange={onChange}
        />
      </View>
      {canClear ? (
        <IconButton
          icon="close-circle-outline"
          size={22}
          iconColor={palette.textSecondary}
          accessibilityLabel={`${t.mobile.clear} ${label}`}
          style={styles.clear}
          onPress={() => onChange(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  grow: { flex: 1 },
  clear: { marginTop: 26, marginRight: -4 },
});
