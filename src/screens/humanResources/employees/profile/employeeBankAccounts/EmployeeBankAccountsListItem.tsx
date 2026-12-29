import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Text } from 'react-native-paper';
import type { EmployeeBankAccount } from '../../../../../api/modules/humanResources/employeeBankAccounts/services';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import EmployeeBankItemActions from './EmployeeBankItemActions';

const t = dictionary.hr.employeeBankAccounts.list;
const tips = dictionary.tooltips;

// Port of live-repo employees/profile/employeeBankAccounts/EmployeeBankAccountsListItem.tsx.
export default function EmployeeBankAccountsListItem({
  account,
}: {
  account: EmployeeBankAccount;
}) {
  const { palette } = useAppTheme();
  const bankDisplayName = account.bank?.short_name
    ? `${account.bank.name} (${account.bank.short_name})`
    : account.bank?.name || account.bank_name || '-';

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text
              style={[styles.bank, { color: palette.textPrimary }]}
              accessibilityLabel={`${tips.bank}: ${bankDisplayName}`}
            >
              {bankDisplayName}
            </Text>
            {account.bank_code ? (
              <Text
                variant="bodySmall"
                style={{ color: palette.textSecondary }}
                accessibilityLabel={`${tips.bankCode}: ${account.bank_code}`}
              >
                {t.code.replace('{code}', account.bank_code)}
              </Text>
            ) : null}
          </View>
          <EmployeeBankItemActions account={account} />
        </View>
        <Text
          variant="bodyMedium"
          numberOfLines={1}
          style={{ color: palette.textPrimary }}
          accessibilityLabel={`${tips.accountName}: ${account.account_name}`}
        >
          {account.account_name}
        </Text>
        <View style={styles.row}>
          <Text
            variant="bodyMedium"
            style={[styles.flex, { color: palette.textSecondary }]}
            accessibilityLabel={`${tips.accountNumber}: ${account.account_number}`}
          >
            {account.account_number}
          </Text>
          {account.is_primary ? (
            <Chip
              compact
              mode="outlined"
              style={{ borderColor: palette.success }}
              textStyle={{ color: palette.success }}
            >
              {t.primary}
            </Chip>
          ) : (
            <Chip compact mode="outlined">
              {t.secondary}
            </Chip>
          )}
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  flex: { flex: 1 },
  bank: { fontFamily: fonts.bold, fontSize: 15 },
});
