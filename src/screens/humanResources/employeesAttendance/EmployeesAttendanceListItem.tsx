import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import type { EmployeeAttendance } from '../../../api/modules/humanResources/employeesAttendance/services';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';

const t = dictionary.hr.employeesAttendance.list;
const tips = dictionary.tooltips;
const typeLabels = t.types as Record<string, string>;

// Port of live-repo employeesAttendance/EmployeesAteendanceListItem.tsx.
export default function EmployeesAttendanceListItem({
  employeeAttendance,
}: {
  employeeAttendance: EmployeeAttendance;
}) {
  const { palette } = useAppTheme();

  // WEB-QUIRK kept: web builds the name as "first last last" (last_name repeated).
  const employeeName = `${employeeAttendance.employee?.first_name ?? ''} ${employeeAttendance.employee?.last_name ?? ''} ${employeeAttendance.employee?.last_name ?? ''}`;
  const employeeNumber = employeeAttendance.employee?.employee_number;
  const typeLabel = typeLabels[employeeAttendance.type] ?? employeeAttendance.type;

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View accessibilityLabel={`${tips.employee}: ${employeeName}`}>
          <Text numberOfLines={1} style={[styles.name, { color: palette.textPrimary }]}>
            {employeeName}
          </Text>
          {employeeNumber ? (
            <Text
              variant="bodySmall"
              numberOfLines={1}
              accessibilityLabel={`${tips.employeeNumber}: ${employeeNumber}`}
              style={{ color: palette.textSecondary }}
            >
              {employeeNumber}
            </Text>
          ) : null}
        </View>

        <View style={styles.row}>
          <Text
            accessibilityLabel={`${tips.attendanceStatus}: ${typeLabel}`}
            style={[styles.cell, { color: palette.textPrimary }]}
          >
            {typeLabel}
          </Text>
          <Text
            accessibilityLabel={`${tips.hoursWorked}: ${employeeAttendance.hours_worked ?? '-'}`}
            style={[styles.cell, { color: palette.textPrimary }]}
          >
            {employeeAttendance.hours_worked ?? '-'}
          </Text>
          <Text
            accessibilityLabel={tips.date}
            style={[styles.cell, { color: palette.textPrimary }]}
          >
            {readableDate(employeeAttendance.date, false) ?? '-'}
          </Text>
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 8 },
  name: { fontFamily: fonts.semiBold, fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cell: { flex: 1 },
});
