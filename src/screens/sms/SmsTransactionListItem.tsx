// Port of live-repo sms/SmsTransactionListItem.tsx (a row of the Transactions tab): the type,
// the amount (+ for top-ups and refunds, in green), the notes, the date and the balance after it.

import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { SmsTransaction } from '../../api/modules/sms/types';
import { dictionary, format } from '../../i18n';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';
import SmsChip from './SmsChip';
import { smsDateTime, transactionTypeLabel, transactionTypeTone } from './smsFormat';

const t = dictionary.admin.sms.transactionRow;

export default function SmsTransactionListItem({ transaction }: { transaction: SmsTransaction }) {
  const { palette } = useAppTheme();
  // Web shows the notes on one line and the whole of them in a hover tooltip; mobile shows the
  // whole notes when the row is tapped.
  const [expanded, setExpanded] = useState(false);
  const isCredit = transaction.type === 'topup' || transaction.type === 'refund';
  const amount = `${isCredit ? '+' : '-'}${Math.abs(transaction.amount)}`;

  return (
    <Pressable
      onPress={() => setExpanded((current) => !current)}
      disabled={!transaction.notes}
      accessibilityRole={transaction.notes ? 'button' : undefined}
      accessibilityState={transaction.notes ? { expanded } : undefined}
      style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}
    >
      <View style={styles.row}>
        <SmsChip
          label={transactionTypeLabel(transaction.type)}
          tone={transactionTypeTone(transaction.type)}
        />
        <Text style={[styles.amount, { color: isCredit ? palette.success : palette.textPrimary }]}>
          {amount}
        </Text>
      </View>
      {transaction.notes ? (
        <Text
          numberOfLines={expanded ? undefined : 1}
          style={[styles.notes, { color: palette.textSecondary }]}
        >
          {transaction.notes}
        </Text>
      ) : null}
      <View style={styles.row}>
        <Text style={[styles.meta, { color: palette.textSecondary }]}>
          {smsDateTime(transaction.created_at)}
        </Text>
        <Text style={[styles.balance, { color: palette.textPrimary }]}>
          {format(t.balanceAfter, { balance: transaction.balance_after })}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 10, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  amount: { fontFamily: fonts.semiBold, fontSize: 14 },
  notes: { fontSize: 13 },
  meta: { fontSize: 13, flexShrink: 1 },
  balance: { fontSize: 14 },
});
