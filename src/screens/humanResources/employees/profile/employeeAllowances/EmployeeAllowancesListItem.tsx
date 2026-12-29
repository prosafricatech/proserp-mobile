import dayjs from 'dayjs';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import type { EmployeeAllowance } from '../../../../../api/modules/humanResources/employeeAllowances/services';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import EmployeeAllowanceItemAction from './EmployeeAllowanceItemAction';

const t = dictionary.hr.employeeAllowances.list;
const tips = dictionary.tooltips;

const formatDate = (value?: string | null) => (value ? dayjs(value).format('YYYY-MM-DD') : '');

// Port of live-repo employees/profile/employeeAllowances/EmployeeAllowancesListItem.tsx.
export default function EmployeeAllowancesListItem({
  employeeAllowance,
}: {
  employeeAllowance: EmployeeAllowance;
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
          <Text
            accessibilityLabel={tips.allowanceType}
            style={[styles.title, { color: palette.textPrimary }]}
          >
            {employeeAllowance.allowance_type?.name ||
              t.typeFallback.replace('{id}', String(employeeAllowance.allowance_type_id))}
          </Text>
          <EmployeeAllowanceItemAction employeeAllowance={employeeAllowance} />
        </View>
        <View style={styles.row}>
          {stat(tips.amount, Number(employeeAllowance.amount || 0).toLocaleString('en-US'))}
          {stat(tips.effectiveFrom, formatDate(employeeAllowance.effective_from) || '-')}
          {stat(tips.effectiveTo, formatDate(employeeAllowance.effective_to) || t.openEnded)}
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  title: { flex: 1, fontFamily: fonts.semiBold, fontSize: 15 },
  stat: { minWidth: 90 },
});
