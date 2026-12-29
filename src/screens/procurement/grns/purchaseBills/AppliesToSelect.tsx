import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Appbar, Chip, Icon, List, Modal, Portal, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';

export type AppliesToOption = { id: number; label: string };

type Props = {
  label: string;
  closeLabel: string;
  options: AppliesToOption[];
  value: number[];
  onChange: (value: number[]) => void;
};

// Mobile stand-in for the multiple <Autocomplete> of web PurchaseBillFormDialog's "Applies To":
// the picked bill items as chips, picked with checkmarks in a full-screen list.
export default function AppliesToSelect({ label, closeLabel, options, value, onChange }: Props) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);
  const toggle = (id: number) =>
    onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);
  const optionLabel = (id: number) => options.find((option) => option.id === id)?.label ?? '';

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={[styles.field, { borderColor: palette.divider, backgroundColor: palette.paper }]}
      >
        <View style={styles.chips}>
          {value.map((id) => (
            <Chip key={id} compact onClose={() => toggle(id)}>
              {optionLabel(id)}
            </Chip>
          ))}
        </View>
        <Icon source="chevron-down" size={22} color={palette.textSecondary} />
      </Pressable>

      <Portal>
        <Modal
          visible={open}
          onDismiss={() => setOpen(false)}
          contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
        >
          <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
            <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
              <Appbar.BackAction accessibilityLabel={closeLabel} onPress={() => setOpen(false)} />
              <Appbar.Content title={label} titleStyle={styles.title} />
            </Appbar.Header>
            <FlatList
              data={options}
              keyExtractor={(item) => String(item.id)}
              renderItem={({ item }) => (
                <List.Item
                  title={item.label}
                  onPress={() => toggle(item.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: value.includes(item.id) }}
                  right={(props) =>
                    value.includes(item.id) ? <List.Icon {...props} icon="check" /> : null
                  }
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
  container: { gap: 4 },
  label: { fontFamily: fonts.medium, fontSize: 13 },
  field: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  title: { fontSize: 16 },
});
