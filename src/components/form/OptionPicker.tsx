// Shared searchable option picker (single or multiple): the mobile stand-in for the MUI
// Autocomplete selectors of live-repo's POS, fuel station and project forms (OutletSelector,
// StoreSelector, UsersSelector, LedgerSelect, ProductSelect, ProjectCategoriesSelector…).

import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import {
  Appbar,
  Button,
  Checkbox,
  Chip,
  HelperText,
  Icon,
  IconButton,
  List,
  Modal,
  Portal,
  ProgressBar,
  Searchbar,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dictionary } from '../../i18n';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';

const common = dictionary.masters.common;
const t = dictionary.posExtra.masters.picker;

export type PickerOption = {
  value: string;
  label: string;
  description?: string;
  // Sub-store indentation (web StoreSelector pads each level by 20px).
  depth?: number;
  // Extra text the search matches (web LedgerSelect also searches code and currency).
  keywords?: string;
};

type Props = {
  label: string;
  options: PickerOption[];
  value: string[];
  // Called on every pick, like MUI Autocomplete's onChange.
  onChange: (values: string[]) => void;
  multiple?: boolean;
  error?: string;
  // Web selectors show a LinearProgress instead of the field while their options load.
  loading?: boolean;
  // Single mode: web Autocomplete's clear (x) button.
  clearable?: boolean;
  // Labels for selected values missing from `options` (e.g. a saved record).
  knownOptions?: PickerOption[];
  // Remote search: typing reports the keyword (the parent queries the backend) instead of
  // filtering `options` locally.
  onSearchChange?: (keyword: string) => void;
  emptyText?: string;
};

// Mobile stand-in for the MUI Autocomplete selectors of the POS master forms (outlets, stores,
// users, ledgers, products…): the field shows the choice (chips when multiple) and opens a
// full-screen searchable list. Checkbox rows when multiple; a tap picks and closes otherwise.
export default function OptionPicker({
  label,
  options,
  value,
  onChange,
  multiple = false,
  error,
  loading = false,
  clearable = false,
  knownOptions,
  onSearchChange,
  emptyText,
}: Props) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (onSearchChange || !keyword) return options;
    return options.filter((option) =>
      `${option.label} ${option.description ?? ''} ${option.keywords ?? ''}`
        .toLowerCase()
        .includes(keyword)
    );
  }, [options, query, onSearchChange]);

  const labelOf = (selected: string) =>
    options.find((option) => option.value === selected)?.label ??
    knownOptions?.find((option) => option.value === selected)?.label ??
    selected;

  const close = () => {
    setOpen(false);
    setQuery('');
    onSearchChange?.('');
  };

  const toggle = (selected: string) => {
    if (!multiple) {
      onChange([selected]);
      close();
      return;
    }
    onChange(
      value.includes(selected) ? value.filter((item) => item !== selected) : [...value, selected]
    );
  };

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text> : null}

      {loading ? (
        <ProgressBar indeterminate color={palette.primary} style={styles.progress} />
      ) : (
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={label}
          style={[
            styles.field,
            {
              borderColor: error ? palette.error : palette.divider,
              backgroundColor: palette.paper,
            },
          ]}
        >
          <View style={styles.fieldBody}>
            {multiple && value.length ? (
              <View style={styles.chips}>
                {value.map((selected) => (
                  <Chip
                    key={selected}
                    compact
                    onClose={() => onChange(value.filter((item) => item !== selected))}
                    closeIconAccessibilityLabel={t.clear}
                  >
                    {labelOf(selected)}
                  </Chip>
                ))}
              </View>
            ) : (
              <Text
                numberOfLines={1}
                style={{ color: value.length ? palette.textPrimary : palette.textSecondary }}
              >
                {value.length ? labelOf(value[0]) : common.select}
              </Text>
            )}
          </View>
          {!multiple && clearable && value.length ? (
            <IconButton
              icon="close"
              size={18}
              accessibilityLabel={t.clear}
              onPress={() => onChange([])}
              style={styles.clear}
            />
          ) : null}
          <Icon source="chevron-down" size={20} color={palette.textSecondary} />
        </Pressable>
      )}

      <HelperText type="error" visible={!!error}>
        {error}
      </HelperText>

      <Portal>
        <Modal
          visible={open}
          onDismiss={close}
          contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
        >
          <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
            <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
              <Appbar.BackAction onPress={close} />
              <Appbar.Content title={label} />
            </Appbar.Header>
            <Searchbar
              placeholder={common.search}
              value={query}
              onChangeText={(text) => {
                setQuery(text);
                onSearchChange?.(text);
              }}
              style={styles.search}
            />
            <FlatList
              data={filtered}
              keyExtractor={(option) => option.value}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={20}
              ListEmptyComponent={
                <Text style={[styles.empty, { color: palette.textSecondary }]}>
                  {emptyText ?? common.noResults}
                </Text>
              }
              renderItem={({ item }) => {
                const checked = value.includes(item.value);
                return (
                  <List.Item
                    title={item.label}
                    description={item.description}
                    onPress={() => toggle(item.value)}
                    style={{ paddingLeft: 8 + (item.depth ?? 0) * 20 }}
                    accessibilityRole={multiple ? 'checkbox' : 'button'}
                    accessibilityState={multiple ? { checked } : { selected: checked }}
                    left={
                      multiple
                        ? () => (
                            <Checkbox.Android
                              status={checked ? 'checked' : 'unchecked'}
                              onPress={() => toggle(item.value)}
                            />
                          )
                        : undefined
                    }
                    right={
                      !multiple && checked
                        ? (props) => <List.Icon {...props} icon="check" />
                        : undefined
                    }
                  />
                );
              }}
            />
            {multiple ? (
              <View style={[styles.actions, { borderColor: palette.divider }]}>
                <Button mode="contained" onPress={close}>
                  {t.done}
                </Button>
              </View>
            ) : null}
          </SafeAreaView>
        </Modal>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: 2 },
  flex: { flex: 1 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  progress: { marginVertical: 12 },
  field: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  fieldBody: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  clear: { margin: 0 },
  modal: { flex: 1 },
  search: { margin: 12 },
  empty: { textAlign: 'center', paddingVertical: 28 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', padding: 12, borderTopWidth: 1 },
});
