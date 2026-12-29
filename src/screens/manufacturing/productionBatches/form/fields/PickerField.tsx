// Mobile stand-in for the batch form's single MUI Autocompletes and Selects (web StoreSelector,
// ProductSelect, CurrencySelector, the "BOM" picker and a BOM line's product): the shared
// SelectInput, with web's clear button (MUI's "x") where web lets the field be emptied, and a
// progress bar while the options load.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, ProgressBar } from 'react-native-paper';
import { type SelectOption, SelectInput } from '../../../../../components/form/SelectField';
import { dictionary, format } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

const t = dictionary.manufacturing.batches;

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
  loading?: boolean;
};

export default function PickerField({
  label,
  options,
  value,
  onChange,
  error,
  disabled,
  clearable = false,
  loading = false,
}: Props) {
  const { palette } = useAppTheme();
  const canClear = clearable && !!value && !disabled;

  return (
    <View>
      <View style={styles.row}>
        <View style={styles.grow}>
          <SelectInput
            label={label}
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
            accessibilityLabel={format(t.mobile.clearField, { field: label })}
            style={styles.clear}
            onPress={() => onChange(null)}
          />
        ) : null}
      </View>
      {loading ? <ProgressBar indeterminate color={palette.primary} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  grow: { flex: 1 },
  clear: { marginTop: 22, marginRight: -4, width: 44, height: 44 },
});
