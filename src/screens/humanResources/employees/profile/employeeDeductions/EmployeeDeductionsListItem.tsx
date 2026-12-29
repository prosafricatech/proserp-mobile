import dayjs from 'dayjs';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import type { EmployeeDeduction } from '../../../../../api/modules/humanResources/employeeDeductions/services';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import EmployeeDeductionItemAction from './EmployeeDeductionItemAction';

const t = dictionary.hr.employeeDeductions.list;
const tips = dictionary.tooltips;

const formatDate = (value?: string | null) => (value ? dayjs(value).format('YYYY-MM-DD') : '');

// Port of live-repo employees/profile/employeeDeductions/EmployeeDeductionsListItem.tsx.
export default function EmployeeDeductionsListItem({
  employeeDeduction,
}: {
  employeeDeduction: EmployeeDeduction;
}) {
  const { palette } = useAppTheme();

  const stat = (label: string, value: string) => (
    <View style={styles.stat} accessibilityLabel={`${label}: ${value}`}>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
    </View>
  );

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text
              accessibilityLabel={tips.deductionType}
              style={[styles.title, { color: palette.textPrimary }]}
            >
              {employeeDeduction.deduction_type?.name ||
                t.typeFallback.replace('{id}', String(employeeDeduction.deduction_type_id))}
            </Text>
            {employeeDeduction.member_no ? (
              <Text
                variant="bodySmall"
                accessibilityLabel={tips.memberNo}
                style={{ color: palette.textSecondary }}
              >
                {t.memberNo.replace('{no}', employeeDeduction.member_no)}
              </Text>
            ) : null}
          </View>
          <EmployeeDeductionItemAction employeeDeduction={employeeDeduction} />
        </View>
        <View style={styles.row}>
          {stat(tips.value, Number(employeeDeduction.value || 0).toLocaleString('en-US'))}
          {stat(tips.effectiveFrom, formatDate(employeeDeduction.effective_from) || '-')}
          {stat(tips.effectiveTo, formatDate(employeeDeduction.effective_to) || t.openEnded)}
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  flex: { flex: 1 },
  title: { fontFamily: fonts.semiBold, fontSize: 15 },
  stat: { minWidth: 90 },
});
