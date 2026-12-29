import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import {
  Appbar,
  Checkbox,
  Chip,
  HelperText,
  Icon,
  Modal,
  Portal,
  Searchbar,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { SelectOption } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';

type Props = {
  label: string;
  options: SelectOption[];
  values: string[];
  onChange: (values: string[]) => void;
  error?: string;
};

// Mobile stand-in for the web multiple Autocompletes used by the store screens
// (ProductSelect multiple, UsersSelector multiple, the product-category filter): the
// selected values show as chips, and a full-screen sheet lists every option with a
// checkbox and a search box. The options are already loaded, so search filters locally.
export default function OptionsMultiSelect({ label, options, values, onChange, error }: Props) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return options;
    return options.filter((option) => option.label.toLowerCase().includes(keyword));
  }, [options, query]);

  const selected = values
    .map((value) => options.find((option) => option.value === value))
    .filter((option): option is SelectOption => !!option);

  const toggle = (value: string) =>
    onChange(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);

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
        onPress={() => setOpen(true)}
        style={[
          styles.selector,
          { borderColor: error ? palette.error : palette.divider, backgroundColor: palette.paper },
        ]}
      >
        {selected.length ? (
          <View style={styles.chips}>
            {selected.map((option) => (
              <Chip key={option.value} compact onClose={() => toggle(option.value)}>
                {option.label}
              </Chip>
            ))}
          </View>
        ) : (
          <Text style={[styles.placeholder, { color: palette.textSecondary }]}>
            {dictionary.masters.common.select}
          </Text>
        )}
        <Icon source="chevron-down" size={20} color={palette.textSecondary} />
      </Pressable>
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
              <Appbar.Content
                title={label}
                subtitle={dictionary.masters.common.selected.replace(
                  '{count}',
                  String(values.length)
                )}
              />
            </Appbar.Header>
            <Searchbar
              placeholder={dictionary.masters.common.search}
              value={query}
              onChangeText={setQuery}
              style={styles.search}
            />
            <FlatList
              data={filtered}
              keyExtractor={(option) => option.value}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={20}
              ListEmptyComponent={
                <Text style={[styles.empty, { color: palette.textSecondary }]}>
                  {dictionary.masters.common.noResults}
                </Text>
              }
              renderItem={({ item }) => (
                <Checkbox.Item
                  label={item.label}
                  status={values.includes(item.value) ? 'checked' : 'unchecked'}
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
    borderRadius: 10,
    padding: 10,
    minHeight: 52,
  },
  placeholder: { flex: 1 },
  chips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  modal: { flex: 1 },
  search: { margin: 12 },
  empty: { textAlign: 'center', paddingVertical: 28 },
  option: { textAlign: 'left' },
});
