import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import type { MyHrContract } from '../../../../api/modules/humanResources/myHr/contracts/services';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { contractStatusColor, formatLabel, formatMoney } from '../myHrFormat';

const t = dictionary.myHr.contracts;

// Port of live-repo humanResources/myHr/contractsTab/MyHrContractsListItem.tsx.
export default function MyHrContractsListItem({ contract }: { contract: MyHrContract }) {
  const { palette } = useAppTheme();
  const color = contractStatusColor(contract.status, palette);
  const period = `${
    contract.start_date ? readableDate(contract.start_date, false) : '—'
  } – ${contract.end_date ? readableDate(contract.end_date, false) : t.present}`;

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <View style={styles.row}>
        <View style={styles.shrink}>
          <Text style={[styles.title, { color: palette.textPrimary }]} numberOfLines={1}>
            {contract.designation?.title || '—'}
          </Text>
          <Text variant="bodyMedium" style={{ color: palette.textSecondary }} numberOfLines={1}>
            {formatLabel(contract.contract_type) || '—'}
          </Text>
        </View>
        <Chip
          compact
          style={{ backgroundColor: color }}
          textStyle={{ color: palette.primaryContrast }}
        >
          {formatLabel(contract.status) || '—'}
        </Chip>
      </View>

      <View accessibilityLabel={`${t.contractPeriod}: ${period}`}>
        <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
          {period}
        </Text>
        {contract.probation_end_date ? (
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {t.probationEnds.replace('{date}', readableDate(contract.probation_end_date, false))}
          </Text>
        ) : null}
      </View>

      <Text
        style={[styles.amount, { color: palette.textPrimary }]}
        accessibilityLabel={`${t.basicSalary}: ${formatMoney(contract.basic_salary) ?? ''}`}
      >
        {formatMoney(contract.basic_salary)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 10, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  shrink: { flexShrink: 1, minWidth: 0 },
  title: { fontFamily: fonts.bold, fontSize: 14 },
  amount: { fontFamily: fonts.semiBold },
});
