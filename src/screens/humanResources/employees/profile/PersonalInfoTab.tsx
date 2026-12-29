import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { formatEnumLabel } from '../employeesShared';
import type { EmployeeProfileSectionProps } from './types';

const t = dictionary.hr.employees;
const labels = t.profile.personal.labels;

type Item = { key: string; label: string; value?: string | null; icon: string };

const translateEnum = (group: Record<string, string> | undefined, value?: string | null) =>
  (value && group?.[value]) || formatEnumLabel(value);

// Port of live-repo employees/profile/PersonalInfoTab.tsx: identity, contact and work cards.
export function PersonalInfoTab({ employee }: EmployeeProfileSectionProps) {
  const { palette } = useAppTheme();

  const displayGender = employee.gender
    ? (t.options.gender as Record<string, string>)[employee.gender.toLowerCase()] ||
      employee.gender.charAt(0).toUpperCase() + employee.gender.slice(1).toLowerCase()
    : undefined;

  const sections: { title: string; items: Item[] }[] = [
    {
      title: t.profile.personal.sections.identity,
      items: [
        {
          key: 'firstName',
          label: labels.firstName,
          value: employee.first_name,
          icon: 'account-outline',
        },
        {
          key: 'middleName',
          label: labels.middleName,
          value: employee.middle_name,
          icon: 'account-outline',
        },
        {
          key: 'lastName',
          label: labels.lastName,
          value: employee.last_name,
          icon: 'account-outline',
        },
        {
          key: 'gender',
          label: labels.gender,
          value: displayGender,
          icon: 'badge-account-outline',
        },
        {
          key: 'dateOfBirth',
          label: labels.dateOfBirth,
          value: employee.date_of_birth ? readableDate(employee.date_of_birth, false) : undefined,
          icon: 'calendar-month-outline',
        },
        {
          key: 'nationalId',
          label: labels.nationalId,
          value: employee.national_id,
          icon: 'fingerprint',
        },
        {
          key: 'passportNumber',
          label: labels.passportNumber,
          value: employee.passport_number,
          icon: 'badge-account-outline',
        },
        { key: 'tin', label: labels.tin, value: employee.tin, icon: 'fingerprint' },
        {
          key: 'residenceStatus',
          label: labels.residenceStatus,
          value: translateEnum(t.residenceStatuses, employee.residence_status),
          icon: 'badge-account-outline',
        },
      ],
    },
    {
      title: t.profile.personal.sections.contact,
      items: [
        {
          key: 'phoneNumber',
          label: labels.phoneNumber,
          value: employee.phone_number,
          icon: 'phone-outline',
        },
        { key: 'email', label: labels.email, value: employee.email, icon: 'email-outline' },
        { key: 'address', label: labels.address, value: employee.address, icon: 'home-outline' },
      ],
    },
    {
      title: t.profile.personal.sections.work,
      items: [
        {
          key: 'department',
          label: labels.department,
          value: employee.department?.name,
          icon: 'office-building-outline',
        },
        {
          key: 'employmentType',
          label: labels.employmentType,
          value: translateEnum(t.employmentTypes, employee.employment_type),
          icon: 'briefcase-outline',
        },
        {
          key: 'joinDate',
          label: labels.joinDate,
          value: employee.join_date ? readableDate(employee.join_date, false) : undefined,
          icon: 'calendar-month-outline',
        },
      ],
    },
  ];

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {sections.map((section) => (
        <View
          key={section.title}
          style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}
        >
          <Text style={[styles.title, { color: palette.textPrimary }]}>{section.title}</Text>
          {section.items.map((item) => (
            <View key={item.key} style={[styles.item, { borderColor: palette.divider }]}>
              <Icon source={item.icon} size={20} color={palette.primary} />
              <View style={styles.flex}>
                <Text style={[styles.caption, { color: palette.textSecondary }]}>{item.label}</Text>
                <Text numberOfLines={1} style={[styles.value, { color: palette.textPrimary }]}>
                  {item.value || '—'}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16, paddingBottom: 32 },
  card: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 10 },
  title: { fontFamily: fonts.semiBold, fontSize: 16, marginBottom: 2 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderWidth: 1,
    borderRadius: 10,
  },
  flex: { flex: 1 },
  caption: { fontSize: 12 },
  value: { fontFamily: fonts.medium, fontSize: 14 },
});
