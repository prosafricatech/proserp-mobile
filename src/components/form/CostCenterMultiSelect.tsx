import React, { useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, View } from 'react-native';
import {
  Appbar,
  Checkbox,
  Chip,
  HelperText,
  Icon,
  List,
  Modal,
  Portal,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../auth/AuthProvider';
import { dictionary } from '../../i18n';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';

export type CostCenterOption = {
  id: number | string;
  name: string;
  type?: string | null;
  cost_centerable_id?: number | string;
};

const types = dictionary.dashboard.costCenterTypes;

// Web groups cost centers by type: manual ones first, Projects (the most numerous) last.
const TYPE_ORDER: [string | null, keyof typeof types][] = [
  [null, 'unspecified'],
  ['Work Center', 'workCenter'],
  ['Sales Outlet', 'salesOutlet'],
  ['Fuel Station', 'fuelStation'],
  ['Project', 'project'],
];

type Props = {
  label: string;
  value: CostCenterOption[];
  onChange: (value: CostCenterOption[]) => void;
  // Web CostCenterSelector onlyTypes: offer only cost centers of these types (e.g. ['Project']).
  onlyTypes?: string[];
  error?: string; // a validation message under the field (e.g. "select at least one")
};

// Mobile port of live-repo masters/costCenters/CostCenterSelector.tsx with `multiple`: the
// signed-in user's cost centers, grouped by type, picked with checkboxes in a full-screen sheet.
export default function CostCenterMultiSelect({ label, value, onChange, onlyTypes, error }: Props) {
  const { authOrganization } = useAuth();
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);
  const options: CostCenterOption[] = useMemo(
    () =>
      (authOrganization?.costCenters ?? []).filter(
        (c: CostCenterOption) => !onlyTypes || onlyTypes.includes(c.type ?? '')
      ),
    [authOrganization?.costCenters, onlyTypes]
  );

  const sections = useMemo(
    () =>
      TYPE_ORDER.map(([type, key]) => ({
        title: types[key],
        data: options.filter((c) =>
          type === null ? !c.type || !TYPE_ORDER.some(([tt]) => tt === c.type) : c.type === type
        ),
      })).filter((s) => s.data.length),
    [options]
  );

  const isSelected = (c: CostCenterOption) => value.some((s) => String(s.id) === String(c.id));
  const toggle = (c: CostCenterOption) =>
    onChange(isSelected(c) ? value.filter((s) => String(s.id) !== String(c.id)) : [...value, c]);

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
            {value.map((c) => (
              <Chip key={String(c.id)} compact onClose={() => toggle(c)}>
                {c.name}
              </Chip>
            ))}
          </View>
        ) : (
          <Text style={[styles.placeholder, { color: palette.textSecondary }]}>{label}</Text>
        )}
        <Icon source="chevron-down" size={20} color={palette.textSecondary} />
      </Pressable>
      {error ? (
        <HelperText type="error" visible>
          {error}
        </HelperText>
      ) : null}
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
            <SectionList
              sections={sections}
              keyExtractor={(c) => String(c.id)}
              renderSectionHeader={({ section }) => (
                <List.Subheader style={{ backgroundColor: palette.background }}>
                  {section.title}
                </List.Subheader>
              )}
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
    borderRadius: 8,
    padding: 10,
    minHeight: 48,
  },
  placeholder: { flex: 1 },
  chips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  modal: { flex: 1 },
  option: { textAlign: 'left' },
});
