import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, Text } from 'react-native-paper';
import type { LedgerOption } from '../../../api/modules/accounts/ledgers/services';
import LedgerSelect from '../../../components/form/LedgerSelect';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { LabeledInput } from './recurringInputs';
import {
  emptyScheduleLine,
  hasHeaderLedger,
  lineErrors,
  pickedSides,
  type LedgerStub,
  type ScheduleLine,
  type ScheduleLines,
  type ScheduleTransactionType,
} from './recurringUtils';

const t = dictionary.accounts.recurringTransactions.form.lines;

// Same ledger choices each transaction type's own form offers; a journal voucher takes any ledger.
const HEADER_GROUPS: Record<ScheduleTransactionType, string[]> = {
  journal_voucher: [],
  payment: [
    'Current Assets',
    'Current Liabilities',
    'Cash and Cash Equivalents',
    'Banks',
    'Accounts Payable',
    'Accounts Receivable',
  ],
  receipt: ['Current Assets', 'Current Liabilities'],
  fund_transfer: ['Cash and cash equivalents'],
};
const DEBIT_GROUPS: Record<ScheduleTransactionType, string[]> = {
  journal_voucher: [],
  payment: ['Assets', 'Expenses', 'Liabilities', 'Capital'],
  receipt: [],
  fund_transfer: ['Cash and cash equivalents', 'Current Assets'],
};
const CREDIT_GROUPS: Record<ScheduleTransactionType, string[]> = {
  journal_voucher: [],
  payment: [],
  receipt: ['Accounts Receivable', 'Accounts Payable', 'Capital', 'Current Assets', 'Liabilities'],
  fund_transfer: [],
};

const money = (amount: number) =>
  amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const asStub = (ledger: LedgerOption | null): LedgerStub =>
  ledger ? { id: ledger.id, name: ledger.name } : null;

// Web LedgerSelect shows its defaultValue even when the ledger is outside the select's groups;
// passing the stored ledger as addedLedger keeps it visible the same way.
const stubAsLedger = (stub: LedgerStub): LedgerOption | null =>
  stub ? { id: stub.id, name: stub.name } : null;

type Props = {
  type: ScheduleTransactionType;
  value: ScheduleLines;
  onChange: (value: ScheduleLines) => void;
};

// Port of live-repo accounts/recurringTransactions/RecurringLinesEditor.tsx: what each posting
// contains (the narration, the bank/source ledger at the top, and every line's ledger, amount and
// description). Each line is a card; web's side-by-side columns stack on a phone.
export default function RecurringLinesEditor({ type, value, onChange }: Props) {
  const { palette } = useAppTheme();
  const sides = pickedSides(type);
  const total = value.lines.reduce((sum, line) => sum + (Number(line.amount) || 0), 0);

  const headerLabel =
    type === 'receipt' ? t.receivedInto : type === 'fund_transfer' ? t.transferredFrom : t.paidFrom;
  const debitLabel =
    type === 'payment' ? t.payTo : type === 'fund_transfer' ? t.transferTo : t.debit;
  const creditLabel = type === 'receipt' ? t.receiveFrom : t.credit;

  const updateLine = (key: string, changes: Partial<ScheduleLine>) =>
    onChange({
      ...value,
      lines: value.lines.map((line) => (line.key === key ? { ...line, ...changes } : line)),
    });

  return (
    <View style={styles.container}>
      <LabeledInput
        label={t.narration}
        value={value.narration}
        multiline
        maxLength={500}
        error={!value.narration.trim() ? t.required : null}
        onChangeText={(narration) => onChange({ ...value, narration })}
      />

      {hasHeaderLedger(type) ? (
        <LedgerSelect
          label={headerLabel}
          value={value.header?.id}
          addedLedger={stubAsLedger(value.header)}
          allowedGroups={HEADER_GROUPS[type]}
          error={!value.header ? t.required : undefined}
          onChange={(ledger) => onChange({ ...value, header: asStub(ledger) })}
        />
      ) : null}

      <Text style={[styles.title, { color: palette.textPrimary }]}>{t.title}</Text>

      {value.lines.map((line, index) => {
        const errors = lineErrors(type, value, line);
        const sameMessage = errors.same ? t.sameLedger : undefined;

        return (
          <View
            key={line.key}
            style={[styles.line, { borderColor: palette.divider, backgroundColor: palette.paper }]}
          >
            <View style={styles.lineHeader}>
              <Text style={{ color: palette.textSecondary }}>
                {format(t.line, { n: index + 1 })}
              </Text>
              <IconButton
                icon="delete-outline"
                size={20}
                accessibilityLabel={t.removeLine}
                disabled={value.lines.length === 1}
                onPress={() =>
                  onChange({
                    ...value,
                    lines: value.lines.filter((item) => item.key !== line.key),
                  })
                }
              />
            </View>

            {sides.debit ? (
              <LedgerSelect
                label={debitLabel}
                value={line.debit?.id}
                addedLedger={stubAsLedger(line.debit)}
                allowedGroups={DEBIT_GROUPS[type]}
                error={errors.debit || errors.same ? (sameMessage ?? t.required) : undefined}
                onChange={(ledger) => updateLine(line.key, { debit: asStub(ledger) })}
              />
            ) : null}
            {sides.credit ? (
              <LedgerSelect
                label={creditLabel}
                value={line.credit?.id}
                addedLedger={stubAsLedger(line.credit)}
                allowedGroups={CREDIT_GROUPS[type]}
                error={errors.credit || errors.same ? (sameMessage ?? t.required) : undefined}
                onChange={(ledger) => updateLine(line.key, { credit: asStub(ledger) })}
              />
            ) : null}

            <LabeledInput
              label={t.amount}
              value={line.amount}
              keyboardType="decimal-pad"
              error={errors.amount ? t.amountRequired : null}
              // Web <input type="number">: digits and one decimal point.
              onChangeText={(text) => {
                if (text === '' || /^\d*\.?\d*$/.test(text)) updateLine(line.key, { amount: text });
              }}
            />
            <LabeledInput
              label={t.description}
              value={line.description}
              error={errors.description ? t.required : null}
              onChangeText={(description) => updateLine(line.key, { description })}
            />
          </View>
        );
      })}

      <View style={styles.footer}>
        <Button
          icon="plus"
          compact
          onPress={() => onChange({ ...value, lines: [...value.lines, emptyScheduleLine()] })}
        >
          {t.addLine}
        </Button>
        <Text style={{ color: palette.textPrimary }}>
          {`${t.total}: `}
          <Text style={styles.strong}>{money(total)}</Text>
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  title: { fontFamily: fonts.semiBold, fontSize: 15, paddingTop: 4 },
  line: { borderWidth: 1, borderRadius: 8, padding: 10, gap: 4 },
  lineHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    rowGap: 8,
  },
  strong: { fontFamily: fonts.bold },
});
