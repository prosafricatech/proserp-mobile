import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import type { BankAccount } from '../../../../api/modules/accounts/bankReconciliation/services';
import { dictionary, format } from '../../../../i18n';
import type { DrawerParamList } from '../../../../navigation/AppDrawer';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { formatDate } from '../reconciliation/format';
import BankAccountListItemAction from './BankAccountListItemAction';

const t = dictionary.accountsExtra.bankReconciliation.accounts;
const tips = dictionary.tooltips;

// Port of live-repo accounts/bankReconciliation/list/BankAccountListItem.tsx: tapping the row
// opens the account's reconciliation workspace.
export default function BankAccountListItem({ bankAccount }: { bankAccount: BankAccount }) {
  const { palette } = useAppTheme();
  const navigation = useNavigation<NavigationProp<DrawerParamList>>();

  const lastReconciled = bankAccount.last_reconciled_date
    ? formatDate(bankAccount.last_reconciled_date)
    : t.never;

  // Web's hover tooltips name each value; here they label it under the value.
  const field = (label: string, value: string) => (
    <View style={styles.field} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
    </View>
  );

  return (
    <Card
      mode="outlined"
      style={[styles.card, { backgroundColor: palette.paper }]}
      accessibilityHint={format(t.openWorkspace, { name: bankAccount.ledger?.name ?? '' })}
      onPress={() =>
        navigation.navigate('BankReconciliationWorkspace', { bankAccountId: bankAccount.id })
      }
    >
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <View
            style={styles.flex}
            accessible
            accessibilityLabel={`${tips.ledger}: ${bankAccount.ledger?.name ?? ''}`}
          >
            <Text style={[styles.ledger, { color: palette.textPrimary }]}>
              {bankAccount.ledger?.name}
            </Text>
          </View>
          <BankAccountListItemAction bankAccount={bankAccount} />
        </View>
        <View style={styles.row}>
          {field(tips.bank, bankAccount.bank?.name || '—')}
          {field(tips.accountNumber, bankAccount.account_number || '—')}
          {field(tips.lastReconciled, lastReconciled)}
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
  ledger: { fontFamily: fonts.semiBold, fontSize: 15 },
  field: { minWidth: 90, flexGrow: 1 },
});
