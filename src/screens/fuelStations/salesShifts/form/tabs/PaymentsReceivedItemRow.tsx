// Port of live-repo fuelStation/shifts/SaleShiftForm/tabs/PaymentsReceivedItemRow.tsx: one
// payment received (paid by, paid to, narration, amount) with its edit and remove buttons.
// Ledger names come from the chart of accounts (web useLedgerSelect's ungroupedLedgerOptions).

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { useFuelLedgerOptions } from '../../../shared/fuelReferenceQueries';
import type { ShiftPaymentValue } from '../shiftForm';
import PaymentsReceived, { type PaymentFormHandle } from './PaymentsReceived';

const tips = dictionary.tooltips;

type Props = {
  item: ShiftPaymentValue;
  index: number;
  /** Registers the row's edit form for "Add and Submit" (null when it closes). */
  trackForm: (handle: PaymentFormHandle | null) => void;
  onChange: (item: ShiftPaymentValue) => void;
  onRemove: () => void;
};

export default function PaymentsReceivedItemRow({
  item,
  index,
  trackForm,
  onChange,
  onRemove,
}: Props) {
  const { palette } = useAppTheme();
  const { ledgers } = useFuelLedgerOptions();
  const [showForm, setShowForm] = useState(false);

  // Web falls back to names the row may carry; the server sends its ledgers with the payment.
  const creditLedgerName =
    ledgers.find((ledger) => ledger.id === item.credit_ledger_id)?.name ??
    item.credit_ledger?.name ??
    '';
  const debitLedgerName =
    ledgers.find((ledger) => ledger.id === item.debit_ledger_id)?.name ??
    item.debit_ledger?.name ??
    '';

  if (showForm) {
    return (
      <PaymentsReceived
        item={item}
        onClose={() => setShowForm(false)}
        onSave={(updated) => {
          onChange(updated);
          setShowForm(false);
        }}
        ref={trackForm}
      />
    );
  }

  return (
    <View style={[styles.row, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <Text style={[styles.index, { color: palette.textSecondary }]}>{index + 1}.</Text>
      <View style={styles.details}>
        <Text
          accessibilityLabel={`${tips.paidBy}: ${creditLedgerName}`}
          style={[styles.bold, { color: palette.textPrimary }]}
        >
          {creditLedgerName}
        </Text>
        <Text
          accessibilityLabel={`${tips.paidTo}: ${debitLedgerName}`}
          style={{ color: palette.textSecondary }}
        >
          {debitLedgerName}
        </Text>
        <View style={styles.line}>
          <Text
            accessibilityLabel={`${tips.narration}: ${item.narration}`}
            style={[styles.narration, { color: palette.textPrimary }]}
          >
            {item.narration}
          </Text>
          <Text
            accessibilityLabel={`${tips.amount}: ${item.amount?.toLocaleString()}`}
            style={[styles.bold, { color: palette.textPrimary }]}
          >
            {item.amount?.toLocaleString()}
          </Text>
        </View>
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
          onPress={onRemove}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 8,
    paddingLeft: 12,
    gap: 8,
  },
  index: { paddingTop: 2 },
  details: { flex: 1, gap: 2, paddingTop: 2 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  narration: { flex: 1 },
  bold: { fontFamily: fonts.bold },
});
