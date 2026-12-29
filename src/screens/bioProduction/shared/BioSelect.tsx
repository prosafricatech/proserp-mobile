// Port of live-repo bioProduction/BioSelect.tsx: the searchable single choice every Bio Farming
// screen uses in place of a plain dropdown. Web's MUI Autocomplete becomes a read-only field
// that opens a full-screen searchable list; options can be disabled (shown, not choosable) and
// carry a hint under the label. A `required` choice cannot be cleared back to nothing.

import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import {
  Appbar,
  HelperText,
  IconButton,
  List,
  Modal,
  Portal,
  ProgressBar,
  Searchbar,
  Text,
  TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

const common = dictionary.masters.common;

export type BioOption = {
  value: string | number;
  label: string;
  /** Shown but cannot be chosen. */
  disabled?: boolean;
  /** A short note under the label, e.g. who occupies a unit. */
  hint?: string;
};

export type BioSelectProps = {
  label: string;
  options: BioOption[];
  value?: string | number | null;
  /** The chosen option's value; '' when the choice is cleared (as web). */
  onChange: (value: string | number) => void;
  /** true marks the field; a string is also shown as the message under it. */
  error?: boolean | string;
  helperText?: string;
  disabled?: boolean;
  loading?: boolean;
  /** A required choice cannot be cleared back to nothing. */
  required?: boolean;
};

const isEmpty = (value: BioSelectProps['value']) =>
  value === undefined || value === null || value === '';

export default function BioSelect({
  label,
  options,
  value,
  onChange,
  error,
  helperText,
  disabled = false,
  loading = false,
  required = false,
}: BioSelectProps) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');

  // Ids can arrive as numbers or strings (route params, form values), so compare as text.
  const selected = isEmpty(value)
    ? undefined
    : options.find((option) => String(option.value) === String(value));

  const visibleOptions = useMemo(() => {
    const query = text.trim().toLowerCase();
    if (!query) return options;
    return options.filter(
      (option) =>
        option.label.toLowerCase().includes(query) || !!option.hint?.toLowerCase().includes(query)
    );
  }, [options, text]);

  const close = () => {
    setOpen(false);
    setText('');
  };

  const choose = (option: BioOption) => {
    if (option.disabled) return;
    onChange(option.value);
    close();
  };

  const errorMessage = typeof error === 'string' ? error : undefined;
  const message = helperText ?? errorMessage;
  const canClear = !required && !disabled && !!selected;

  return (
    <View>
      {label ? <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text> : null}

      <View style={styles.row}>
        <Pressable
          style={styles.flex}
          onPress={() => setOpen(true)}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityValue={{ text: selected?.label ?? '' }}
          accessibilityState={{ disabled }}
        >
          {/* pointerEvents="none" lets the Pressable receive the tap instead of the input. */}
          <View pointerEvents="none">
            <TextInput
              mode="outlined"
              value={selected?.label ?? ''}
              placeholder={common.select}
              editable={false}
              disabled={disabled}
              error={!!error}
              outlineStyle={styles.outline}
              outlineColor={palette.divider}
              textColor={palette.textPrimary}
              placeholderTextColor={palette.textSecondary}
              style={{ backgroundColor: palette.paper }}
              right={<TextInput.Icon icon="chevron-down" color={palette.textSecondary} />}
            />
          </View>
        </Pressable>

        {canClear ? (
          <IconButton
            icon="close-circle-outline"
            size={20}
            style={styles.clear}
            onPress={() => onChange('')}
            accessibilityLabel={dictionary.accountsExtra.transactions.pickers.clear}
          />
        ) : null}
      </View>

      {message ? (
        <HelperText type={error ? 'error' : 'info'} visible>
          {message}
        </HelperText>
      ) : null}

      <Portal>
        <Modal
          visible={open}
          onDismiss={close}
          contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
        >
          <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
            <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
              <Appbar.BackAction onPress={close} accessibilityLabel={dictionary.tooltips.close} />
              <Appbar.Content title={label} />
            </Appbar.Header>

            <Searchbar
              placeholder={common.search}
              value={text}
              onChangeText={setText}
              style={styles.search}
              autoFocus
            />
            <ProgressBar indeterminate visible={loading} color={palette.primary} />

            <FlatList
              data={visibleOptions}
              keyExtractor={(option) => String(option.value)}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={20}
              ListEmptyComponent={
                <Text style={[styles.empty, { color: palette.textSecondary }]}>
                  {loading ? common.loading : common.noResults}
                </Text>
              }
              renderItem={({ item }) => (
                <List.Item
                  title={item.label}
                  titleNumberOfLines={3}
                  description={item.hint}
                  disabled={item.disabled}
                  style={item.disabled ? styles.disabledOption : undefined}
                  onPress={() => choose(item)}
                  accessibilityState={{
                    disabled: !!item.disabled,
                    selected: item === selected,
                  }}
                  right={(props) =>
                    item === selected ? <List.Icon {...props} icon="check" /> : null
                  }
                />
              )}
            />
          </SafeAreaView>
        </Modal>
      </Portal>
    </View>
  );
}

/** Web useStatusOptions: Active / Inactive. */
export const useStatusOptions = (): BioOption[] => [
  { value: 'active', label: dictionary.bioProduction.common.active },
  { value: 'inactive', label: dictionary.bioProduction.common.inactive },
];

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  clear: { margin: 0, width: 44, height: 44 },
  modal: { flex: 1 },
  search: { margin: 12 },
  empty: { textAlign: 'center', paddingVertical: 28 },
  disabledOption: { opacity: 0.5 },
});
