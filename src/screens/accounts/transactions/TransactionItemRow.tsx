import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, IconButton, Text } from 'react-native-paper';
import { useLedgerSelectOptions } from '../../../components/form/LedgerSelect';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import TransactionItemForm, {
  type SetTransactionItems,
  type TransactionItem,
  type TransactionItemFormHandle,
} from './TransactionItemForm';

// Port of live-repo accounts/transactions/TransactionItemRow.tsx: a saved line of a payment,
// receipt or transfer with its edit and remove actions. Edit swaps the row for
// TransactionItemForm.

const labels = dictionary.accounts.forms.transactions.itemRow.labels;
const tips = dictionary.tooltips;

export type TransactionItemRowProps = {
  setClearFormKey: React.Dispatch<React.SetStateAction<number>>;
  isReceipt?: boolean;
  isPayment?: boolean;
  isTransfer?: boolean;
  selectedCurrencyId: number;
  item: TransactionItem;
  index: number;
  items?: TransactionItem[];
  setItems: SetTransactionItems;
  costCenterIds?: number[];
  // Registers the row's edit form with the document form (unsaved-line warning, "Add and
  // Submit").
  formRef?: React.Ref<TransactionItemFormHandle>;
};

export default function TransactionItemRow({
  setClearFormKey,
  isReceipt = false,
  isPayment = false,
  isTransfer = false,
  selectedCurrencyId,
  item,
  index,
  items = [],
  setItems,
  costCenterIds,
  formRef,
}: TransactionItemRowProps) {
  const { palette } = useAppTheme();
  const [showForm, setShowForm] = useState(false);
  const { ledgers } = useLedgerSelectOptions();

  if (showForm) {
    return (
      <TransactionItemForm
        ref={formRef}
        setClearFormKey={setClearFormKey}
        isPayment={isPayment}
        isTransfer={isTransfer}
        isReceipt={isReceipt}
        item={item}
        setShowForm={setShowForm}
        index={index}
        items={items}
        selectedCurrencyId={selectedCurrencyId}
        setItems={setItems}
        costCenterIds={costCenterIds}
      />
    );
  }

  const debitLedger = ledgers.find((ledger) => ledger.id === item.debit_ledger_id);
  const creditLedger = ledgers.find((ledger) => ledger.id === item.credit_ledger_id);
  const ledgerName =
    isPayment || isTransfer
      ? debitLedger?.name || item.debitLedgerName
      : isReceipt
        ? creditLedger?.name || item.creditLedgerName
        : undefined;
  const relatableLabel =
    item.relatable_type === 'bill'
      ? labels.bill
      : item.relatable_type === 'invoice'
        ? labels.invoice
        : labels.purchaseOrder;

  const removeItem = () => {
    setItems((current) => {
      const next = [...current];
      next.splice(index, 1);
      return next;
    });
  };

  return (
    <View>
      <Divider />
      <View style={styles.row}>
        <Text style={[styles.index, { color: palette.textSecondary }]}>{index + 1}.</Text>

        <View style={styles.body}>
          {isPayment || isTransfer || isReceipt ? (
            <Text
              style={[styles.ledger, { color: palette.textPrimary }]}
              accessibilityLabel={`${isReceipt ? tips.credit : tips.debit}: ${ledgerName ?? ''}`}
            >
              {ledgerName}
            </Text>
          ) : null}
          <Text
            style={{ color: palette.textPrimary }}
            accessibilityLabel={`${tips.description}: ${item.description}`}
          >
            {item.description}
          </Text>
          {(isPayment || isReceipt) && item.relatableNo ? (
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {relatableLabel}: {item.relatableNo}
            </Text>
          ) : null}
        </View>

        <View style={styles.side}>
          <Text
            style={[styles.amount, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.amount}: ${item.amount?.toLocaleString()}`}
          >
            {item.amount?.toLocaleString()}
          </Text>
          <View style={styles.actions}>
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
              onPress={removeItem}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 8, gap: 8 },
  index: { fontFamily: fonts.semiBold, minWidth: 22, paddingTop: 2 },
  body: { flex: 1, gap: 2 },
  ledger: { fontFamily: fonts.semiBold },
  side: { alignItems: 'flex-end' },
  amount: { fontFamily: fonts.semiBold, paddingTop: 2 },
  actions: { flexDirection: 'row' },
});
