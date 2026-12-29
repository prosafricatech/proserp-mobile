import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Icon, Text } from 'react-native-paper';
import type { SalaryChange } from '../../../../../api/modules/humanResources/employeeAuditTrail/services';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';

const tips = dictionary.tooltips;

// Web formatMoney: TZS currency, no decimals.
const formatMoney = (value: number) =>
  value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'TZS',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });

// Port of live-repo employees/profile/auditTrail/SalaryHistoryListItem.tsx.
export default function SalaryHistoryListItem({ change }: { change: SalaryChange }) {
  const { palette } = useAppTheme();
  const fromSalary = formatMoney(Number(change.from_basic_salary));
  const toSalary = formatMoney(Number(change.to_basic_salary));

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <Text
          variant="bodyMedium"
          accessibilityLabel={tips.effectiveDate}
          style={{ color: palette.textPrimary }}
        >
          {change.effective_date ? readableDate(change.effective_date, false) : '-'}
        </Text>
        <View style={styles.row} accessibilityLabel={`${tips.fromTo}: ${fromSalary} → ${toSalary}`}>
          <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
            {fromSalary}
          </Text>
          <Icon source="arrow-right" size={18} color={palette.textSecondary} />
          <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
            {toSalary}
          </Text>
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
});
