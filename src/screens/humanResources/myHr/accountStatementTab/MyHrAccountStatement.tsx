import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Icon, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import {
  myHrAccountStatementApi,
  type StatementFilters,
} from '../../../../api/modules/humanResources/myHr/accountStatement/services';
import { useAuth } from '../../../../auth/AuthProvider';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import LedgerStatementTable, { formatBalance, useStatementRows } from './LedgerStatementTable';

const t = dictionary.myHr.accountStatement;

// Port of live-repo humanResources/myHr/accountStatementTab/MyHrAccountStatement.tsx: the
// employee's own payable ledger, a liability account that increases with Credit.
export default function MyHrAccountStatement() {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>([]);
  const [fromDate, setFromDate] = useState<string | null>(null);
  const [toDate, setToDate] = useState<string | null>(null);
  const [appliedFilters, setAppliedFilters] = useState<StatementFilters>({});

  const { data, isLoading, isFetching, isError, error } = useQuery({
    queryKey: ['myHr', authOrganization?.organization?.id, 'accountStatement', appliedFilters],
    queryFn: () => myHrAccountStatementApi.accountStatement(appliedFilters),
  });
  const statement = useStatementRows(data?.transactions, 'CR');

  const handleFilter = () =>
    setAppliedFilters({
      ...(fromDate ? { from: fromDate } : {}),
      ...(toDate ? { to: toDate } : {}),
      ...(costCenters.length ? { cost_center_ids: costCenters.map((c) => c.id) } : {}),
    });

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <CostCenterMultiSelect label={t.costCenters} value={costCenters} onChange={setCostCenters} />
      <View style={styles.dates}>
        <View style={styles.flex}>
          <DateTimeInput label={t.from} value={fromDate} onChange={setFromDate} />
        </View>
        <View style={styles.flex}>
          <DateTimeInput label={t.to} value={toDate} minDate={fromDate} onChange={setToDate} />
        </View>
      </View>
      <Button mode="contained" loading={isFetching} onPress={handleFilter}>
        {t.filter}
      </Button>

      {isLoading ? (
        <ActivityIndicator style={styles.loading} />
      ) : isError ? (
        <View style={styles.center}>
          <Icon source="bank-outline" size={50} color={palette.textSecondary} />
          <Text style={[styles.centerText, { color: palette.textPrimary }]}>
            {getErrorMessage(error)}
          </Text>
        </View>
      ) : (
        <>
          <Text style={[styles.title, { color: palette.primary }]}>
            {t.statementTitle.replace('{name}', data?.filters?.ledger?.name ?? '')}
          </Text>
          <View style={styles.totals}>
            <View style={styles.flex}>
              <Text style={[styles.totalLabel, { color: palette.primary }]}>{t.totalDebits}</Text>
              <Text style={{ color: palette.textPrimary }}>
                {formatBalance(statement.totalDebits)}
              </Text>
            </View>
            <View style={styles.flex}>
              <Text style={[styles.totalLabel, { color: palette.primary }]}>{t.totalCredits}</Text>
              <Text style={{ color: palette.textPrimary }}>
                {formatBalance(statement.totalCredits)}
              </Text>
            </View>
          </View>
          {statement.rows.length === 0 ? (
            <Text style={[styles.empty, { color: palette.textSecondary }]}>{t.noTransactions}</Text>
          ) : (
            <LedgerStatementTable {...statement} />
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  flex: { flex: 1 },
  dates: { flexDirection: 'row', gap: 8 },
  loading: { marginTop: 24 },
  center: { alignItems: 'center', paddingVertical: 32, gap: 8 },
  centerText: { textAlign: 'center', fontSize: 15 },
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center' },
  totals: { flexDirection: 'row', gap: 8 },
  totalLabel: { fontFamily: fonts.semiBold },
  empty: { textAlign: 'center', paddingVertical: 24 },
});
