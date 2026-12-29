import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Appbar, Checkbox, Chip, Icon, Modal, Portal, Searchbar, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { RFQStakeholder } from '../../../../api/modules/procurement/rfqs/types';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';

type Props = {
  label: string;
  options: RFQStakeholder[];
  value: RFQStakeholder[];
  onChange: (value: RFQStakeholder[]) => void;
};

// Web StakeholderSelector option label (also what its search matches).
const optionLabel = (stakeholder: RFQStakeholder) =>
  `${stakeholder.name}${stakeholder.phone ? ` (${stakeholder.phone})` : ''}`;

// Mobile port of live-repo StakeholderSelector with `multiple`: the chosen suppliers as chips,
// picked with checkboxes in a full-screen searchable list.
export default function RFQSupplierSelect({ label, options, value, onChange }: Props) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return options;
    return options.filter((option) => optionLabel(option).toLowerCase().includes(search));
  }, [options, query]);

  const isSelected = (option: RFQStakeholder) =>
    value.some((selected) => Number(selected.id) === Number(option.id));
  const toggle = (option: RFQStakeholder) =>
    onChange(
      isSelected(option)
        ? value.filter((selected) => Number(selected.id) !== Number(option.id))
        : [...value, option]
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
        style={[styles.selector, { borderColor: palette.divider, backgroundColor: palette.paper }]}
      >
        {value.length ? (
          <View style={styles.chips}>
            {value.map((stakeholder) => (
              <Chip key={String(stakeholder.id)} compact onClose={() => toggle(stakeholder)}>
                {stakeholder.name}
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
            <FlatList
              data={filtered}
              keyExtractor={(option) => String(option.id)}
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
  modal: { flex: 1, margin: 0 },
  search: { margin: 12 },
  option: { textAlign: 'left' },
});
