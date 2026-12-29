// Shared multiple-choice picker: the mobile stand-in for web's MUI Autocomplete `multiple`
// selectors (POS/accounts reports, SMS bulk send, Files Shelf, project budgets, UsersSelector).

import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Appbar,
  Checkbox,
  Chip,
  Icon,
  Modal,
  Portal,
  Searchbar,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dictionary } from '../../i18n';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';

export type MultiOption<T extends string | number> = {
  value: T;
  label: string;
  // Shorter text for the chip of a picked option (web renderTags), e.g. the counter name only.
  chipLabel?: string;
};

type Props<T extends string | number> = {
  label: string;
  options: MultiOption<T>[];
  // Picked values in display order. A new pick is appended, a removed one dropped, like web
  // Autocomplete `multiple` onChange.
  value: T[];
  onChange: (value: T[]) => void;
  loading?: boolean;
  disabled?: boolean;
};

const same = (a: string | number, b: string | number) => String(a) === String(b);

// The picked values as chips, chosen with checkboxes in a full-screen, searchable sheet.
export default function MultiSelect<T extends string | number>({
  label,
  options,
  value,
  onChange,
  loading,
  disabled,
}: Props<T>) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((option) => option.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  const selected = value
    .map((item) => options.find((option) => same(option.value, item)))
    .filter((option): option is MultiOption<T> => !!option);

  const isPicked = (item: T) => value.some((picked) => same(picked, item));
  const toggle = (item: T) =>
    onChange(isPicked(item) ? value.filter((picked) => !same(picked, item)) : [...value, item]);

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
        disabled={disabled || loading}
        onPress={() => setOpen(true)}
        style={[styles.selector, { borderColor: palette.divider, backgroundColor: palette.paper }]}
      >
        {selected.length ? (
          <View style={styles.chips}>
            {selected.map((option) => (
              <Chip key={String(option.value)} compact onClose={() => toggle(option.value)}>
                {option.chipLabel ?? option.label}
              </Chip>
            ))}
          </View>
        ) : (
          <Text style={[styles.placeholder, { color: palette.textSecondary }]}>{label}</Text>
        )}
        {loading ? (
          <ActivityIndicator size={16} />
        ) : (
          <Icon source="chevron-down" size={20} color={palette.textSecondary} />
        )}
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
              renderItem={({ item }) => (
                <Checkbox.Item
                  label={item.label}
                  status={isPicked(item.value) ? 'checked' : 'unchecked'}
                  onPress={() => toggle(item.value)}
                  position="leading"
                  labelStyle={styles.option}
                />
              )}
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
    borderRadius: 8,
    padding: 10,
    minHeight: 48,
    gap: 6,
  },
  placeholder: { flex: 1 },
  chips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  modal: { flex: 1 },
  search: { margin: 12 },
  option: { textAlign: 'left' },
});
