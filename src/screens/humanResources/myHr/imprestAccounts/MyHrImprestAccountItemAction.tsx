import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Appbar,
  Button,
  IconButton,
  Modal,
  Portal,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getErrorMessage } from '../../../../api/client';
import type { StatementFilters } from '../../../../api/modules/humanResources/myHr/accountStatement/services';
import {
  myHrImprestAccountsApi,
  type ImprestLedgerLink,
} from '../../../../api/modules/humanResources/myHr/imprestAccounts/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import LedgerStatementTable, {
  useStatementRows,
} from '../accountStatementTab/LedgerStatementTable';

const t = dictionary.myHr.imprest;
const ts = dictionary.myHr.accountStatement;

// Port of live-repo imprestAccountsTab/MyHrImprestAccountItemAction.tsx: the ledger statement
// with a From / To filter. Imprest is an asset account, so it increases with Debit.
export default function MyHrImprestAccountItemAction({ link }: { link: ImprestLedgerLink }) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const [open, setOpen] = useState(false);
  const [fromDate, setFromDate] = useState<string | null>(null);
  const [toDate, setToDate] = useState<string | null>(null);
  const [appliedFilters, setAppliedFilters] = useState<StatementFilters>({});

  const { data, isLoading, isFetching, isError, error } = useQuery({
    queryKey: [
      'myHr',
      authOrganization?.organization?.id,
      'imprestStatement',
      link.ledger_id,
      appliedFilters,
    ],
    queryFn: () => myHrImprestAccountsApi.imprestStatement(link.ledger_id, appliedFilters),
    enabled: open,
  });
  const statement = useStatementRows(data?.transactions, 'DR');

  const handleFilter = () =>
    setAppliedFilters({
      ...(fromDate ? { from: fromDate } : {}),
      ...(toDate ? { to: toDate } : {}),
    });

  return (
    <>
      <IconButton
        icon="eye-outline"
        size={20}
        accessibilityLabel={t.viewStatement}
        onPress={() => setOpen(true)}
      />
      {open ? (
        <Portal>
          <Modal
            visible
            onDismiss={() => setOpen(false)}
            contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
          >
            <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
              <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
                <Appbar.Content
                  title={t.statementTitle.replace('{name}', link.ledger?.name || t.defaultName)}
                />
                <Appbar.Action icon="close" onPress={() => setOpen(false)} />
              </Appbar.Header>
              <ScrollView contentContainerStyle={styles.content}>
                <View style={styles.dates}>
                  <View style={styles.flex}>
                    <DateTimeInput label={ts.from} value={fromDate} onChange={setFromDate} />
                  </View>
                  <View style={styles.flex}>
                    <DateTimeInput
                      label={ts.to}
                      value={toDate}
                      minDate={fromDate}
                      onChange={setToDate}
                    />
                  </View>
                </View>
                <Button mode="contained" loading={isFetching} onPress={handleFilter}>
                  {ts.filter}
                </Button>
                {isLoading ? (
                  <ActivityIndicator style={styles.loading} />
                ) : isError ? (
                  <Text style={[styles.center, { color: palette.textPrimary }]}>
                    {getErrorMessage(error)}
                  </Text>
                ) : statement.rows.length === 0 ? (
                  <Text style={[styles.center, { color: palette.textSecondary }]}>
                    {ts.noTransactions}
                  </Text>
                ) : (
                  <LedgerStatementTable {...statement} />
                )}
              </ScrollView>
              <View style={[styles.footer, { borderColor: palette.divider }]}>
                <Button onPress={() => setOpen(false)}>{t.cancel}</Button>
              </View>
            </SafeAreaView>
          </Modal>
        </Portal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  dates: { flexDirection: 'row', gap: 8 },
  loading: { marginTop: 24 },
  center: { textAlign: 'center', paddingVertical: 24, fontSize: 15 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', padding: 8, borderTopWidth: 1 },
});
