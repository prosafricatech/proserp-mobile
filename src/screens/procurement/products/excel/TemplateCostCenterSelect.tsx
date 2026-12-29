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
import { useAuth } from '../../../../auth/AuthProvider';
import type { CostCenterOption } from '../../../../components/form/CostCenterMultiSelect';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';

const extra = dictionary.procurementExtra.products.excelTemplate;
const types = dictionary.dashboard.costCenterTypes;

// Web CostCenterSelector groupOrder: the "Not Specified" option (type 'Unassigned') and cost
// centers without a type share the "Unspecified" group; any other type follows Projects.
const GROUP_RANK: Record<string, number> = {
  Unassigned: -1,
  '': 0,
  'Work Center': 1,
  'Sales Outlet': 2,
  'Fuel Station': 3,
  Project: 4,
};
const GROUP_LABELS: Record<string, string> = {
  'Work Center': types.workCenter,
  'Sales Outlet': types.salesOutlet,
  'Fuel Station': types.fuelStation,
  Project: types.project,
};
const groupRank = (type: string) => GROUP_RANK[type] ?? Object.keys(GROUP_RANK).length;
const groupLabel = (type: string) =>
  !type || type === 'Unassigned' ? types.unspecified : (GROUP_LABELS[type] ?? type);

// Web createNotSpecifiedOption().
const NOT_SPECIFIED: CostCenterOption = { id: -1, name: extra.notSpecified, type: 'Unassigned' };

type Props = {
  value: CostCenterOption[];
  error?: string;
  onChange: (value: CostCenterOption[]) => void;
};

// Port of web CostCenterSelector as used by ExcelTemplateDownloadTab (multiple, allowSameType,
// withNotSpecified): the signed-in user's cost centers plus "Not Specified", grouped by type.
export default function TemplateCostCenterSelect({ value, error, onChange }: Props) {
  const { authOrganization } = useAuth();
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);

  const sections = useMemo(() => {
    const options: CostCenterOption[] = [NOT_SPECIFIED, ...(authOrganization?.costCenters ?? [])];
    const sorted = [...options].sort((a, b) => groupRank(a.type ?? '') - groupRank(b.type ?? ''));
    const groups: { title: string; data: CostCenterOption[] }[] = [];
    sorted.forEach((option) => {
      const title = groupLabel(option.type ?? '');
      const group = groups.find((item) => item.title === title);
      if (group) group.data.push(option);
      else groups.push({ title, data: [option] });
    });
    return groups;
  }, [authOrganization?.costCenters]);

  const isSelected = (option: CostCenterOption) =>
    value.some((item) => String(item.id) === String(option.id));
  const toggle = (option: CostCenterOption) =>
    onChange(
      isSelected(option)
        ? value.filter((item) => String(item.id) !== String(option.id))
        : [...value, option]
    );

  return (
    <View>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{extra.costCenter}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={extra.costCenter}
        onPress={() => setOpen(true)}
        style={[styles.selector, { borderColor: error ? palette.error : palette.divider }]}
      >
        {value.length ? (
          <View style={styles.chips}>
            {value.map((option) => (
              <Chip key={String(option.id)} compact onClose={() => toggle(option)}>
                {option.name}
              </Chip>
            ))}
          </View>
        ) : (
          <Text style={[styles.placeholder, { color: palette.textSecondary }]}>
            {extra.costCenter}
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
          onDismiss={() => setOpen(false)}
          contentContainerStyle={[styles.modal, { backgroundColor: palette.paper }]}
        >
          <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
            <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
              <Appbar.BackAction onPress={() => setOpen(false)} />
              <Appbar.Content title={extra.costCenter} />
            </Appbar.Header>
            <SectionList
              sections={sections}
              keyExtractor={(option) => String(option.id)}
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
    borderRadius: 10,
    padding: 10,
    minHeight: 52,
  },
  placeholder: { flex: 1 },
  chips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  modal: { flex: 1 },
  option: { textAlign: 'left' },
});
