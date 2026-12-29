import React, { useEffect, useMemo, useState } from 'react';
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

// The field the link pickers (BillPicker, InvoicePicker, PurchaseOrderPicker) share: the mobile
// stand-in for web's MUI <Autocomplete> with async options. A read-only field opens a
// full-screen searchable list; the clear button is web Autocomplete's clear (x) icon.

export type PickerFieldOption = {
  key: string;
  label: string;
  description?: string;
};

type Props = {
  label: string;
  options: PickerFieldOption[];
  // The selected option. Its label is passed in so the field still shows a value that is not in
  // the current list (web Autocomplete keeps showing its value too).
  selectedKey: string | null;
  selectedLabel?: string;
  // null when the selection is cleared.
  onSelect: (key: string | null) => void;
  loading?: boolean;
  disabled?: boolean;
  error?: string;
  icon?: string;
  clearable?: boolean;
  // Server-side search: the typed text goes to the owner, which narrows its query. Without it the
  // list is filtered on the device.
  onSearchChange?: (text: string) => void;
};

// Async selectors wait for a pause in typing before they query (AsyncAutocompleteField uses the
// same 300ms).
export function useDebouncedValue(value: string, delay = 300) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

// Server searches start from two characters (project rule for async selectors); shorter text
// asks for the unfiltered list.
export function searchKeyword(debouncedText: string) {
  const keyword = debouncedText.trim();
  return keyword.length >= 2 ? keyword : '';
}

export default function PickerField({
  label,
  options,
  selectedKey,
  selectedLabel,
  onSelect,
  loading = false,
  disabled = false,
  error,
  icon,
  clearable = true,
  onSearchChange,
}: Props) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');

  const remoteSearch = !!onSearchChange;

  const visibleOptions = useMemo(() => {
    const query = text.trim().toLowerCase();
    if (remoteSearch || !query) return options;
    return options.filter(
      (option) =>
        option.label.toLowerCase().includes(query) ||
        !!option.description?.toLowerCase().includes(query)
    );
  }, [options, remoteSearch, text]);

  const changeText = (value: string) => {
    setText(value);
    onSearchChange?.(value);
  };

  const close = () => {
    setOpen(false);
    changeText('');
  };

  const choose = (key: string) => {
    onSelect(key);
    close();
  };

  const canClear = clearable && !disabled && selectedKey !== null;
  const shortRemoteText = remoteSearch && text.trim().length === 1;
  const emptyText = loading
    ? dictionary.masters.common.loading
    : shortRemoteText
      ? dictionary.masters.common.typeMore
      : dictionary.masters.common.noResults;

  return (
    <>
      {label ? <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text> : null}

      <View style={styles.row}>
        <Pressable
          style={styles.flex}
          onPress={() => setOpen(true)}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ disabled }}
        >
          {/* pointerEvents="none" lets the Pressable receive the tap instead of the input. */}
          <View pointerEvents="none">
            <TextInput
              mode="outlined"
              value={selectedLabel ?? ''}
              placeholder={dictionary.masters.common.select}
              editable={false}
              disabled={disabled}
              error={!!error}
              outlineStyle={styles.outline}
              outlineColor={palette.divider}
              style={{ backgroundColor: palette.paper }}
              left={
                icon ? (
                  <TextInput.Icon icon={icon} color={palette.textSecondary} size={20} />
                ) : undefined
              }
              right={<TextInput.Icon icon="chevron-down" color={palette.textSecondary} />}
            />
          </View>
        </Pressable>

        {canClear ? (
          <IconButton
            icon="close-circle-outline"
            size={20}
            onPress={() => onSelect(null)}
            accessibilityLabel={dictionary.accountsExtra.transactions.pickers.clear}
          />
        ) : null}
      </View>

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
              placeholder={dictionary.masters.common.search}
              value={text}
              onChangeText={changeText}
              style={styles.search}
              autoFocus
            />
            <ProgressBar indeterminate visible={loading} color={palette.primary} />

            <FlatList
              data={visibleOptions}
              keyExtractor={(option) => option.key}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={20}
              ListEmptyComponent={
                <Text style={[styles.empty, { color: palette.textSecondary }]}>{emptyText}</Text>
              }
              renderItem={({ item }) => (
                <List.Item
                  title={item.label}
                  titleNumberOfLines={3}
                  description={item.description}
                  onPress={() => choose(item.key)}
                  right={(props) =>
                    item.key === selectedKey ? <List.Icon {...props} icon="check" /> : null
                  }
                />
              )}
            />
          </SafeAreaView>
        </Modal>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  modal: { flex: 1 },
  search: { margin: 12 },
  empty: { textAlign: 'center', paddingVertical: 28 },
});
