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
import type { ProductOption } from '../../../api/modules/processApproval/requisitions/services';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

type Props = {
  label: string;
  options: ProductOption[];
  value: ProductOption[];
  error?: string;
  onChange: (value: ProductOption[]) => void;
};

// Mobile stand-in for the web multiple Autocomplete with checkbox options and chips (used by
// ProductsMergeForm): selected products show as chips, picked in a searchable full-screen list.
export default function ProductMultiSelect({ label, options, value, error, onChange }: Props) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((product) => product.name.toLowerCase().includes(q));
  }, [options, query]);

  const isSelected = (product: ProductOption) => value.some((item) => item.id === product.id);
  const toggle = (product: ProductOption) =>
    onChange(
      isSelected(product) ? value.filter((item) => item.id !== product.id) : [...value, product]
    );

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
        style={[styles.selector, { borderColor: error ? palette.error : palette.divider }]}
      >
        {value.length ? (
          <View style={styles.chips}>
            {value.map((product) => (
              <Chip key={product.id} compact onClose={() => toggle(product)}>
                {product.name}
              </Chip>
            ))}
          </View>
        ) : (
          <Text style={[styles.placeholder, { color: palette.textSecondary }]}>
            {dictionary.organizationForm.select}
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
              <Appbar.Content title={label} />
            </Appbar.Header>
            <Searchbar
              placeholder={dictionary.organizationForm.search}
              value={query}
              onChangeText={setQuery}
              style={styles.search}
            />
            <Text style={[styles.count, { color: palette.textSecondary }]}>
              {format(dictionary.masters.common.selected, { count: value.length })}
            </Text>
            <FlatList
              data={filtered}
              keyExtractor={(product) => String(product.id)}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={20}
              renderItem={({ item }) => (
                <Checkbox.Item
                  label={item.name}
                  status={isSelected(item) ? 'checked' : 'unchecked'}
                  onPress={() => toggle(item)}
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
  search: { marginHorizontal: 12, marginTop: 12 },
  count: { marginHorizontal: 16, marginVertical: 8 },
  option: { textAlign: 'left' },
});
