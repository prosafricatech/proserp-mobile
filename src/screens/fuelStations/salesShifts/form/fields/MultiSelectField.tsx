// Mobile stand-in for the shift form's MUI Autocomplete `multiple` pickers (Select Cashiers,
// Select Pumps): the picked options as chips, chosen with checkboxes in a full-screen, searchable
// sheet. An option can carry a second line (web renderOption's caption).

import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Appbar, Checkbox, Chip, Icon, Modal, Portal, Searchbar, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

export type MultiOption = {
  value: number;
  label: string;
  /** A second line under the option (web's caption). */
  description?: string;
  /** The chip of a picked option (web getOptionLabel), when it differs from the label. */
  chipLabel?: string;
};

type Props = {
  label: string;
  placeholder?: string;
  options: MultiOption[];
  value: number[];
  onChange: (value: number[]) => void;
  disabled?: boolean;
};

export default function MultiSelectField({
  label,
  placeholder,
  options,
  value,
  onChange,
  disabled,
}: Props) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? options.filter(
          (option) =>
            option.label.toLowerCase().includes(q) ||
            !!option.description?.toLowerCase().includes(q)
        )
      : options;
  }, [options, query]);

  // Web shows the picked options in the options' order.
  const picked = options.filter((option) => value.includes(option.value));
  const toggle = (item: number) =>
    onChange(value.includes(item) ? value.filter((id) => id !== item) : [...value, item]);

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !!disabled }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[styles.selector, { borderColor: palette.divider, backgroundColor: palette.paper }]}
      >
        {picked.length ? (
          <View style={styles.chips}>
            {picked.map((option) => (
              <Chip
                key={option.value}
                compact
                onClose={disabled ? undefined : () => toggle(option.value)}
              >
                {option.chipLabel ?? option.label}
              </Chip>
            ))}
          </View>
        ) : (
          <Text style={[styles.placeholder, { color: palette.textSecondary }]}>
            {placeholder ?? label}
          </Text>
        )}
        <Icon source="chevron-down" size={20} color={palette.textSecondary} />
      </Pressable>

      <Portal>
        <Modal
          visible={open}
          onDismiss={close}
          contentContainerStyle={[styles.modal, { backgroundColor: palette.paper }]}
        >
          <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
            <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
              <Appbar.BackAction onPress={close} />
              <Appbar.Content title={label} />
            </Appbar.Header>
            <Searchbar
              placeholder={dictionary.organizationForm.search}
              value={query}
              onChangeText={setQuery}
              style={styles.search}
            />
            <FlatList
              data={filtered}
              keyExtractor={(option) => String(option.value)}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={20}
              renderItem={({ item }) => {
                const checked = value.includes(item.value);
                return (
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                    accessibilityLabel={item.label}
                    onPress={() => toggle(item.value)}
                    style={styles.option}
                  >
                    <Checkbox.Android
                      status={checked ? 'checked' : 'unchecked'}
                      onPress={() => toggle(item.value)}
                    />
                    <View style={styles.grow}>
                      <Text style={[styles.optionLabel, { color: palette.textPrimary }]}>
                        {item.label}
                      </Text>
                      {item.description ? (
                        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                          {item.description}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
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
  grow: { flex: 1 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    minHeight: 48,
    gap: 6,
  },
  chips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  placeholder: { flex: 1 },
  modal: { flex: 1 },
  search: { margin: 12 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 48,
  },
  optionLabel: { fontFamily: fonts.medium },
});
