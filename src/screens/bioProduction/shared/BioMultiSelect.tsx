// Port of live-repo bioProduction/BioMultiSelect.tsx: BioSelect's searchable choice for picking
// any number of options. The chosen ones show as chips (tap a chip's x to drop it); the list
// opens full screen with a checkbox per option.

import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import {
  Appbar,
  Checkbox,
  Chip,
  HelperText,
  Icon,
  List,
  Modal,
  Portal,
  ProgressBar,
  Searchbar,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import type { BioOption } from './BioSelect';

const common = dictionary.masters.common;

export type BioMultiSelectProps = {
  label: string;
  options: BioOption[];
  value: (string | number)[];
  onChange: (value: (string | number)[]) => void;
  loading?: boolean;
  disabled?: boolean;
  helperText?: string;
  /** Shown in the field while nothing is chosen (default "Select"). */
  placeholder?: string;
};

export default function BioMultiSelect({
  label,
  options,
  value,
  onChange,
  loading = false,
  disabled = false,
  helperText,
  placeholder,
}: BioMultiSelectProps) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');

  const chosen = useMemo(() => new Set(value.map(String)), [value]);
  // Web shows the chosen options in the list's order.
  const selected = options.filter((option) => chosen.has(String(option.value)));

  const visibleOptions = useMemo(() => {
    const query = text.trim().toLowerCase();
    if (!query) return options;
    return options.filter(
      (option) =>
        option.label.toLowerCase().includes(query) || !!option.hint?.toLowerCase().includes(query)
    );
  }, [options, text]);

  const toggle = (option: BioOption) =>
    onChange(
      chosen.has(String(option.value))
        ? selected.filter((item) => item !== option).map((item) => item.value)
        : [...selected.map((item) => item.value), option.value]
    );

  const close = () => {
    setOpen(false);
    setText('');
  };

  return (
    <View>
      {label ? <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text> : null}

      <Pressable
        onPress={() => setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: selected.map((option) => option.label).join(', ') }}
        accessibilityState={{ disabled }}
        style={[
          styles.selector,
          { borderColor: palette.divider, backgroundColor: palette.paper },
          disabled && styles.disabled,
        ]}
      >
        {selected.length ? (
          <View style={styles.chips}>
            {selected.map((option) => (
              <Chip
                key={String(option.value)}
                compact
                disabled={disabled}
                onClose={disabled ? undefined : () => toggle(option)}
                closeIconAccessibilityLabel={dictionary.accountsExtra.transactions.pickers.clear}
              >
                {option.label}
              </Chip>
            ))}
          </View>
        ) : (
          <Text style={[styles.placeholder, { color: palette.textSecondary }]}>
            {placeholder ?? common.select}
          </Text>
        )}
        <Icon source="chevron-down" size={20} color={palette.textSecondary} />
      </Pressable>

      {helperText ? (
        <HelperText type="info" visible>
          {helperText}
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
              renderItem={({ item }) => {
                const checked = chosen.has(String(item.value));
                return (
                  <List.Item
                    title={item.label}
                    titleNumberOfLines={3}
                    description={item.hint}
                    onPress={() => toggle(item)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                    left={() => (
                      <View pointerEvents="none" style={styles.checkbox}>
                        <Checkbox status={checked ? 'checked' : 'unchecked'} />
                      </View>
                    )}
                  />
                );
              }}
            />
          </SafeAreaView>
        </Modal>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    minHeight: 52,
  },
  disabled: { opacity: 0.6 },
  placeholder: { flex: 1 },
  chips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  modal: { flex: 1 },
  search: { margin: 12 },
  empty: { textAlign: 'center', paddingVertical: 28 },
  checkbox: { justifyContent: 'center', paddingLeft: 8 },
});
