import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import type { LedgerListRow } from '../../../../api/modules/accounts/ledgers/services';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import LedgerListItemAction from './LedgerListItemAction';

const tips = dictionary.tooltips;
const t = dictionary.accountsExtra.ledgers.list;

const twoDecimals = (value: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 });

// Port of live-repo accounts/ledgers/list/LedgerListItem.tsx: name (alias), nature : group, the
// balance with its side (in the ledger's own currency when it has one) and the row actions.
function LedgerListItem({
  ledger,
  onNotice,
}: {
  ledger: LedgerListRow;
  onNotice: (message: string) => void;
}) {
  const { palette } = useAppTheme();

  // WEB-QUIRK: the alias is added whenever it is not null, so an empty alias shows as "()".
  const name = `${ledger.name}${ledger.alias !== null ? ` (${ledger.alias})` : ''}`;
  const natureGroup = `${ledger.ledger_group.nature.name} : ${ledger.ledger_group.name}`;

  const amount = ledger.foreign_balance
    ? `${ledger.currency?.symbol ?? ''}${twoDecimals(ledger.foreign_balance.amount)}`
    : ledger.balance?.amount !== undefined && ledger.balance?.amount !== null
      ? twoDecimals(ledger.balance.amount)
      : '';
  const side = ledger.foreign_balance?.side ?? ledger.balance?.side;
  const balance = `${amount}${side ? ` ${side}` : ''}`;
  const balanceLabel = ledger.foreign_balance
    ? format(t.balanceForeign, { code: ledger.currency?.code ?? '' })
    : t.balance;

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.row}>
        <View style={styles.text}>
          <Text
            variant="titleMedium"
            accessibilityLabel={`${tips.nameAlias}: ${name}`}
            style={{ color: palette.textPrimary }}
          >
            {name}
          </Text>
          <Text
            variant="bodySmall"
            accessibilityLabel={`${tips.natureGroup}: ${natureGroup}`}
            style={{ color: palette.textSecondary }}
          >
            {natureGroup}
          </Text>
          <Text
            accessibilityLabel={`${balanceLabel}: ${balance}`}
            style={[styles.balance, { color: palette.textPrimary }]}
          >
            {balance}
          </Text>
        </View>
        <LedgerListItemAction ledger={ledger} onNotice={onNotice} />
      </Card.Content>
    </Card>
  );
}

export default memo(LedgerListItem);

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  text: { flex: 1, gap: 4 },
  balance: { fontFamily: fonts.medium },
});
