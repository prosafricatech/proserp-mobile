import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Appbar, Checkbox, Chip, Icon, Modal, Portal, Searchbar, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';

type Props<T> = {
  label: string;
  placeholder: string;
  options: T[];
  value: T[];
  onChange: (value: T[]) => void;
  getKey: (item: T) => number;
  getLabel: (item: T) => string;
  disabled?: boolean;
};

// Mobile form of web's MUI <Autocomplete multiple> in the reconciliation rows: the picked items
// as removable chips, and a full-screen searchable checklist. The sheet (and its Portal) only
// mounts while open, because a workspace page renders up to 50 rows with one picker each.
export default function MatchPicker<T>({
  label,
  placeholder,
  options,
  value,
  onChange,
  getKey,
  getLabel,
  disabled = false,
}: Props<T>) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  // MUI's default filter: the option label contains the typed text, ignoring case.
  const filtered = useMemo(() => {
    const typed = query.trim().toLowerCase();
    return typed ? options.filter((item) => getLabel(item).toLowerCase().includes(typed)) : options;
  }, [options, query, getLabel]);

  const isSelected = (item: T) => value.some((picked) => getKey(picked) === getKey(item));
  const toggle = (item: T) =>
    onChange(
      isSelected(item)
        ? value.filter((picked) => getKey(picked) !== getKey(item))
        : [...value, item]
    );
  const close = () => {
    setOpen(false);
    setQuery('');
  };

  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        style={[
          styles.field,
          {
            borderColor: palette.divider,
            backgroundColor: palette.paper,
            opacity: disabled ? 0.6 : 1,
          },
        ]}
      >
        <View style={styles.chips}>
          {value.length ? (
            value.map((item) => (
              <Chip
                key={getKey(item)}
                compact
                style={styles.chip}
                textStyle={styles.chipText}
                onClose={disabled ? undefined : () => toggle(item)}
                closeIcon="close"
              >
                {getLabel(item)}
              </Chip>
            ))
          ) : (
            <Text style={{ color: palette.textSecondary }}>{placeholder}</Text>
          )}
        </View>
        <Icon source="chevron-down" size={22} color={palette.textSecondary} />
      </Pressable>

      {open ? (
        <Portal>
          <Modal
            visible
            onDismiss={close}
            contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
          >
            <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
              <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
                <Appbar.BackAction onPress={close} />
                <Appbar.Content title={label} />
              </Appbar.Header>
              <Searchbar
                placeholder={placeholder || dictionary.organizationForm.search}
                value={query}
                onChangeText={setQuery}
                style={styles.search}
              />
              <FlatList
                data={filtered}
                keyExtractor={(item) => String(getKey(item))}
                keyboardShouldPersistTaps="handled"
                initialNumToRender={20}
                renderItem={({ item }) => (
                  <Checkbox.Item
                    mode="android"
                    position="leading"
                    label={getLabel(item)}
                    labelStyle={styles.optionLabel}
                    labelVariant="bodyMedium"
                    status={isSelected(item) ? 'checked' : 'unchecked'}
                    onPress={() => toggle(item)}
                  />
                )}
              />
            </SafeAreaView>
          </Modal>
        </Portal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { maxWidth: '100%' },
  chipText: { fontSize: 12 },
  modal: { flex: 1, margin: 0 },
  search: { margin: 12 },
  optionLabel: { textAlign: 'left' },
});
