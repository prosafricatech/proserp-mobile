import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Text } from 'react-native-paper';
import type { EmployeeContract } from '../../../../../api/modules/humanResources/employeesContracts/types';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';
import EmployeesContractsItemActions from './EmployeesContractsItemActions';

const t = dictionary.hr.employeesContracts;
const tips = dictionary.tooltips;

// Port of live-repo employees/profile/employeesContracts/EmployeesContractsListItem.tsx.
export default function EmployeesContractsListItem({ contract }: { contract: EmployeeContract }) {
  const { palette } = useAppTheme();

  const contractType =
    (t.contractTypes as Record<string, string>)[contract?.contract_type ?? ''] ??
    contract?.contract_type;
  // WEB-QUIRK kept: readableDate with its default time part, like web.
  const startDate = contract?.start_date ? readableDate(contract.start_date) : '-';
  const basicSalary = contract.basic_salary
    ? contract.basic_salary.toLocaleString('en-US', {
        maximumFractionDigits: 2,
        minimumFractionDigits: 2,
      })
    : '-';
  const status = (t.status as Record<string, string>)[contract.status] ?? contract.status;
  // Web: active → success chip, anything else → primary chip.
  const statusColor = contract.status === 'active' ? palette.success : palette.primary;

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <Text
            style={[styles.title, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.contractType}: ${contractType}`}
          >
            {contractType}
          </Text>
          <EmployeesContractsItemActions contract={contract} />
        </View>
        <View style={styles.row}>
          <Text
            variant="bodyMedium"
            style={[styles.flex, { color: palette.textSecondary }]}
            accessibilityLabel={`${tips.startDate}: ${startDate}`}
          >
            {startDate}
          </Text>
          <Text
            style={[styles.amount, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.basicSalary}: ${basicSalary}`}
          >
            {basicSalary}
          </Text>
        </View>
        <View style={styles.row} accessibilityLabel={`${tips.contractStatus}: ${status}`}>
          <Chip
            compact
            mode="outlined"
            style={{ borderColor: statusColor }}
            textStyle={{ color: statusColor }}
          >
            {status}
          </Chip>
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  flex: { flex: 1 },
  title: { fontFamily: fonts.bold, fontSize: 15, flexShrink: 1 },
  amount: { fontFamily: fonts.semiBold },
});
