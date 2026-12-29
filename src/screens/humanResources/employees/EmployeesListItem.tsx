import { useNavigation, type NavigationProp, type ParamListBase } from '@react-navigation/native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import type { Employee } from '../../../api/modules/humanResources/employees/services';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import EmployeeItemActions from './EmployeeItemActions';
import EmployeePhotoUpload from './EmployeePhotoUpload';
import { employmentTypeLabel, formatEmploymentType } from './employeesShared';

const t = dictionary.hr.employees;
const tips = dictionary.tooltips;

type Props = {
  employee: Employee;
  onNotice: (message: string) => void;
};

// Port of live-repo employees/EmployeesListItem.tsx. Web's grid columns become one card:
// identity (opens the profile), department & designation, contact, employment.
export default function EmployeesListItem({ employee, onNotice }: Props) {
  const { palette } = useAppTheme();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const { checkOrganizationPermission } = useAuth();

  const fullName = [employee.first_name, employee.middle_name, employee.last_name]
    .filter(Boolean)
    .join(' ');

  const openProfile = () => navigation.navigate('EmployeeProfile', { id: employee.id });

  const secondary = { color: palette.textSecondary };

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <View style={styles.header}>
        <Pressable
          style={styles.identity}
          accessibilityRole="link"
          accessibilityLabel={tips.viewEmployeeProfile}
          onPress={openProfile}
        >
          <EmployeePhotoUpload
            employeeId={employee.id}
            photoPath={employee.photo_path}
            firstName={employee.first_name}
            size={36}
            editable={false}
          />
          <View style={styles.flex}>
            <Text numberOfLines={1} style={[styles.name, { color: palette.textPrimary }]}>
              {fullName}
            </Text>
            <View style={styles.inline}>
              <Text numberOfLines={1} style={secondary}>
                {employee.employee_number}
              </Text>
              {employee.is_active === false ? (
                <Chip
                  compact
                  mode="outlined"
                  style={[styles.inactiveChip, { borderColor: palette.warning }]}
                  textStyle={[styles.inactiveText, { color: palette.warning }]}
                >
                  {t.list.status.inactive}
                </Chip>
              ) : null}
            </View>
          </View>
        </Pressable>
        {checkOrganizationPermission(PERMISSIONS.EMPLOYEES_UPDATE) ? (
          <EmployeeItemActions employee={employee} onNotice={onNotice} />
        ) : null}
      </View>

      <View accessibilityLabel={tips.departmentAndDesignation} style={styles.block}>
        <Text numberOfLines={1} style={{ color: palette.textPrimary }}>
          {employee.department?.name}
        </Text>
        <Text numberOfLines={1} style={secondary}>
          {employee.active_contract?.designation?.title}
        </Text>
      </View>

      <View accessibilityLabel={tips.contact} style={styles.block}>
        <Text numberOfLines={1} style={{ color: palette.textPrimary }}>
          {employee.email}
        </Text>
        <Text numberOfLines={1} style={secondary}>
          {employee.phone_number}
        </Text>
      </View>

      <View accessibilityLabel={tips.employment} style={[styles.block, styles.inline]}>
        <Chip compact>{employmentTypeLabel(employee.employment_type, formatEmploymentType)}</Chip>
        <Text numberOfLines={1} style={secondary}>
          {t.list.labels.joined}:{' '}
          {employee.join_date ? new Date(employee.join_date).toLocaleDateString() : '-'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    gap: 6,
  },
  header: { flexDirection: 'row', alignItems: 'center' },
  identity: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
  name: { fontFamily: fonts.semiBold, fontSize: 14 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  inactiveChip: { height: 22 },
  inactiveText: { fontSize: 11, marginVertical: 0 },
  block: { paddingTop: 4 },
});
