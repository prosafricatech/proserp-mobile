import React from 'react';
import { StyleSheet } from 'react-native';
import { Chip, Tooltip } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';

// The backend's wording for a transaction a Recurring Schedule generated
// (see Transaction::isScheduled and JournalVoucher::systemSource).
export const RECURRING_SOURCE = 'a Recurring Schedule';

// Port of live-repo accounts/recurringTransactions/RecurringTag.tsx. Marks a transaction that was
// posted automatically by a recurring schedule, so it is recognisable wherever transactions are
// listed or shown. Web's hover tooltip becomes a long-press tooltip.
export default function RecurringTag() {
  const { palette } = useAppTheme();
  const t = dictionary.accountsExtra.journalsRecurring.recurringTag;

  return (
    <Tooltip title={t.tooltip}>
      <Chip
        compact
        mode="outlined"
        accessibilityLabel={`${t.label}. ${t.tooltip}`}
        style={[styles.chip, { borderColor: palette.info }]}
        textStyle={[styles.text, { color: palette.info }]}
      >
        {t.label}
      </Chip>
    </Tooltip>
  );
}

const styles = StyleSheet.create({
  chip: { marginLeft: 8, alignSelf: 'flex-start' },
  text: { fontSize: 11, lineHeight: 14, marginVertical: 2 },
});
