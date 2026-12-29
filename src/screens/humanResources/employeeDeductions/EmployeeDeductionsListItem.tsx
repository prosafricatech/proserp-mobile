// Port of live-repo humanResources/employeeDeductions/EmployeeDeductionsListItem.tsx.
import dayjs from 'dayjs';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import type { EmployeeDeduction } from '../../../api/modules/humanResources/payrollEmployeeDeductions/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useAllEmployees } from '../employees/EmployeeSelector';
import EmployeeDeductionItemAction from './EmployeeDeductionItemAction';

const t = dictionary.hr.employeeDeductions.list;
const tips = dictionary.tooltips;

export default function EmployeeDeductionsListItem({
  employeeDeduction,
}: {
  employeeDeduction: EmployeeDeduction;
}) {
  const { palette } = useAppTheme();
  // Web reads the employee from EmployeesProvider first, then the eager-loaded relation.
  const { data: employees } = useAllEmployees();
  const employee = employees?.find((item) => item.id === employeeDeduction.employee_id);
  const employeeName = employee
    ? `${employee.first_name || ''} ${employee.middle_name || ''} ${employee.last_name || ''}`.trim()
    : `${employeeDeduction.employee?.first_name || ''} ${employeeDeduction.employee?.last_name || ''}`.trim() ||
      t.employeeFallback.replace('{id}', String(employeeDeduction.employee_id));

  const field = (tooltip: string, value: string) => (
    <View style={styles.field} accessibilityLabel={`${tooltip}: ${value}`}>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {tooltip}
      </Text>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
    </View>
  );

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <Text
            style={[styles.name, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.employee}: ${employeeName}`}
          >
            {employeeName}
          </Text>
          <EmployeeDeductionItemAction employeeDeduction={employeeDeduction} />
        </View>
        <View style={styles.row}>
          {field(
            tips.deductionType,
            employeeDeduction.deduction_type?.name ||
              t.typeFallback.replace('{id}', String(employeeDeduction.deduction_type_id))
          )}
          {field(tips.value, Number(employeeDeduction.value || 0).toLocaleString('en-US'))}
        </View>
        <View style={styles.row}>
          {field(
            tips.effectiveFrom,
            employeeDeduction.effective_from
              ? dayjs(employeeDeduction.effective_from).format('YYYY-MM-DD')
              : '-'
          )}
          {field(
            tips.effectiveTo,
            employeeDeduction.effective_to
              ? dayjs(employeeDeduction.effective_to).format('YYYY-MM-DD')
              : t.openEnded
          )}
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flex: 1, fontFamily: fonts.semiBold, fontSize: 14 },
  field: { flex: 1 },
});
