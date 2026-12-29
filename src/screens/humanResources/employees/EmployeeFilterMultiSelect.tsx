import React, { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Appbar,
  Checkbox,
  Chip,
  Icon,
  Modal,
  Portal,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

type Option = { id: number; label: string };

type Props = {
  label: string;
  options: Option[];
  value: number[];
  loading?: boolean;
  onChange: (value: number[]) => void;
};

// Mobile stand-in for web DepartmentSelector / DesignationSelector with `multiple`: selected
// values as chips, picked with checkboxes in a full-screen sheet.
export default function EmployeeFilterMultiSelect({
  label,
  options,
  value,
  loading,
  onChange,
}: Props) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);

  const toggle = (id: number) =>
    onChange(value.includes(id) ? value.filter((item) => item !== id) : [...value, id]);
  const selected = options.filter((option) => value.includes(option.id));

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
          onDismiss={() => setOpen(false)}
          contentContainerStyle={[styles.modal, { backgroundColor: palette.paper }]}
        >
          <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
            <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
              <Appbar.BackAction onPress={() => setOpen(false)} />
              <Appbar.Content title={label} />
            </Appbar.Header>
            <FlatList
              data={options}
              keyExtractor={(option) => String(option.id)}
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
  option: { textAlign: 'left' },
});
