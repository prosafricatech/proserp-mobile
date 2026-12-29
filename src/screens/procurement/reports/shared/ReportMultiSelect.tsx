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
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';

export type MultiOption = { id: number; label: string };

type Props = {
  label: string;
  options: MultiOption[];
  // Selected ids, in the order they were picked (web Autocomplete `multiple` keeps that order).
  value: number[];
  onChange: (value: number[]) => void;
  loading?: boolean;
};

// Mobile stand-in for web's Autocomplete `multiple` pickers in the procurement reports
// (StakeholderSelector, StoreSelector, product categories): the picked values as chips, chosen
// with checkboxes in a full-screen, searchable sheet.
export default function ReportMultiSelect({ label, options, value, onChange, loading }: Props) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((option) => option.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  const selected = value
    .map((id) => options.find((option) => option.id === id))
    .filter((option): option is MultiOption => !!option);

  const toggle = (id: number) =>
    onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  if (loading) return <ActivityIndicator style={styles.loading} />;

  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => setOpen(true)}
        style={[styles.selector, { borderColor: palette.divider, backgroundColor: palette.paper }]}
      >
        {selected.length ? (
          <View style={styles.chips}>
            {selected.map((option) => (
              <Chip key={option.id} compact onClose={() => toggle(option.id)}>
                {option.label}
              </Chip>
            ))}
          </View>
        ) : (
          <Text style={[styles.placeholder, { color: palette.textSecondary }]}>{label}</Text>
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
              keyExtractor={(option) => String(option.id)}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={20}
              renderItem={({ item }) => (
                <Checkbox.Item
                  label={item.label}
                  status={value.includes(item.id) ? 'checked' : 'unchecked'}
                  onPress={() => toggle(item.id)}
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
  loading: { marginVertical: 8 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    minHeight: 48,
  },
  placeholder: { flex: 1 },
  chips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  modal: { flex: 1 },
  search: { margin: 12 },
  option: { textAlign: 'left' },
});
