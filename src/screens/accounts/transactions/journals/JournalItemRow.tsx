import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import type { LedgerOption } from '../../../../api/modules/accounts/ledgers/services';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import JournalItemForm, { type JournalItemFormHandle } from './JournalItemForm';
import type { JournalLine } from './journalQueries';

const extra = dictionary.accountsExtra.journalsRecurring.journalForm;
const tips = dictionary.tooltips;

type Props = {
  item: JournalLine;
  index: number;
  // Every ledger (web ungroupedLedgerOptions).
  ledgers: LedgerOption[];
  selectedCurrencyId?: number;
  allowInvoiceLink: boolean;
  costCenterIds?: number[];
  onReplace: (index: number, line: JournalLine) => void;
  onRemove: (index: number) => void;
  onNotice: (message: string) => void;
  // Registers the row's edit form with the voucher form (unsaved-line warning, "Add and
  // Submit").
  formRef?: React.Ref<JournalItemFormHandle>;
};

// Port of live-repo accounts/transactions/journals/JournalItemRow.tsx: an added journal line with
// edit and remove buttons. Web's column tooltips become small labels.
export default function JournalItemRow({
  item,
  index,
  ledgers,
  selectedCurrencyId,
  allowInvoiceLink,
  costCenterIds,
  onReplace,
  onRemove,
  onNotice,
  formRef,
}: Props) {
  const { palette } = useAppTheme();
  const [showForm, setShowForm] = useState(false);

  // WEB-QUIRK: the names come from the ledger list only, so a new line on "Diff. in Opening
  // Balances" (not in that list) shows no ledger name until the voucher is saved.
  const debitLedger = ledgers.find((ledger) => ledger.id === item.debit_ledger_id);
  const creditLedger = ledgers.find((ledger) => ledger.id === item.credit_ledger_id);

  if (showForm) {
    return (
      <JournalItemForm
        ref={formRef}
        item={item}
        ledgers={ledgers}
        selectedCurrencyId={selectedCurrencyId}
        allowInvoiceLink={allowInvoiceLink}
        costCenterIds={costCenterIds}
        onNotice={onNotice}
        onCloseEdit={() => setShowForm(false)}
        onSubmit={(line) => {
          onReplace(index, line);
          setShowForm(false);
        }}
      />
    );
  }

  const field = (label: string, value?: string) => (
    <View style={styles.field}>
      <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[styles.flex, { color: palette.textPrimary }]}>{value}</Text>
    </View>
  );

  return (
    <View style={[styles.row, { borderColor: palette.divider }]}>
      <Text style={[styles.number, { color: palette.textPrimary }]}>
        {format(extra.lineNumber, { n: index + 1 })}
      </Text>
      <View style={styles.body}>
        {field(tips.debit, debitLedger?.name || item.debitLedgerName)}
        {field(tips.credit, creditLedger?.name || item.creditLedgerName)}
        {field(tips.description, item.description)}
        {allowInvoiceLink && item.relatableNo ? (
          <Text style={[styles.caption, { color: palette.textSecondary }]}>{item.relatableNo}</Text>
        ) : null}
        <Text style={[styles.amount, { color: palette.textPrimary }]}>
          {item.amount?.toLocaleString()}
        </Text>
      </View>
      <View>
        <IconButton
          icon="pencil-outline"
          size={20}
          accessibilityLabel={tips.editItem}
          onPress={() => setShowForm(true)}
        />
        <IconButton
          icon="close-box"
          size={20}
          iconColor={palette.error}
          accessibilityLabel={tips.removeItem}
          onPress={() => onRemove(index)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
  },
  number: { minWidth: 22, fontFamily: fonts.medium, paddingTop: 2 },
  body: { flex: 1, gap: 2 },
  field: { flexDirection: 'row', gap: 8 },
  label: { width: 88, fontSize: 12, paddingTop: 2 },
  caption: { fontSize: 12, marginLeft: 96 },
  amount: { fontFamily: fonts.semiBold, textAlign: 'right', marginTop: 4 },
});
