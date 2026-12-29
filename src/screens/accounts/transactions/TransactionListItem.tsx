import { useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Badge, Chip, IconButton, Text, Tooltip } from 'react-native-paper';
import type {
  JournalVoucherTransaction,
  PaymentTransaction,
  ReceiptTransaction,
  Transaction,
  TransferTransaction,
} from '../../../api/modules/accounts/transactions/types';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import AttachmentForm from '../../filesShelf/attachments/AttachmentForm';
import SaleInvoiceAdjustmentItemAction from '../../pos/counter/salesListItem/invoice/saleAdjustment/SaleInvoiceAdjustmentItemAction';
import RecurringTag, { RECURRING_SOURCE } from '../recurringTransactions/RecurringTag';
import JournalItemAction from './journals/JournalItemAction';
import PaymentItemAction from './payments/PaymentItemAction';
import ReceiptItemAction from './receipts/ReceiptItemAction';
import {
  ATTACHMENTABLE_TYPES,
  currencyAmount,
  transactionKeys,
  type TransactionListType,
} from './transactionHelpers';
import TransferItemAction from './transfers/TransferItemAction';

// Port of live-repo accounts/transactions/TransactionListItem.tsx: one card per transaction
// with its date, voucher and requisition numbers, recurring and cancelled marks, reference, cost
// centers, narration, amount, attachments and the type's actions menu.

const t = dictionary.accountsExtra.transactions.list;
const tips = dictionary.tooltips;

// Web JumboChipsGroup max.
const MAX_COST_CENTERS = 3;

type Props = {
  transaction: Transaction;
  type: TransactionListType;
  onNotice: (message: string) => void;
};

export default function TransactionListItem({ transaction, type, onNotice }: Props) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const [attachOpen, setAttachOpen] = useState(false);
  const [allCostCenters, setAllCostCenters] = useState(false);

  const date = readableDate(transaction.transaction_date);
  const amount = currencyAmount(transaction.amount, transaction.currency?.code);
  const attachmentableType = ATTACHMENTABLE_TYPES[type];
  const costCenters = transaction.cost_centers ?? [];
  const shownCostCenters = allCostCenters ? costCenters : costCenters.slice(0, MAX_COST_CENTERS);
  const hiddenCount = costCenters.length - shownCostCenters.length;

  const renderAction = () => {
    switch (type) {
      case 'payments':
        return (
          <PaymentItemAction transaction={transaction as PaymentTransaction} onNotice={onNotice} />
        );
      case 'receipts':
        return (
          <ReceiptItemAction transaction={transaction as ReceiptTransaction} onNotice={onNotice} />
        );
      case 'transfers':
        return (
          <TransferItemAction
            transaction={transaction as TransferTransaction}
            onNotice={onNotice}
          />
        );
      case 'journal_vouchers':
        return (
          <JournalItemAction
            transaction={transaction as JournalVoucherTransaction}
            onNotice={onNotice}
          />
        );
      case 'debit':
      case 'credit':
        return (
          <SaleInvoiceAdjustmentItemAction
            transaction={transaction}
            type={type}
            onNotice={onNotice}
          />
        );
      default:
        return null;
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <View style={styles.top}>
        <View style={styles.body}>
          <Text
            style={[styles.date, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.date}: ${date}`}
          >
            {date}
          </Text>

          <View style={styles.numbers}>
            <Text
              style={[styles.voucherNo, { color: palette.textPrimary }]}
              accessibilityLabel={`${tips.voucherNumber}: ${transaction.voucherNo}`}
            >
              {transaction.voucherNo}
            </Text>
            {transaction.requisitionNo ? (
              <Text
                variant="bodySmall"
                style={{ color: palette.textSecondary }}
                accessibilityLabel={`${tips.requisitionNo}: ${transaction.requisitionNo}`}
              >
                {` - ${transaction.requisitionNo}`}
              </Text>
            ) : null}
            {transaction.system_source === RECURRING_SOURCE ? <RecurringTag /> : null}
            {transaction.cancelled_at ? (
              <Tooltip title={transaction.cancel_reason || t.cancelled}>
                <Chip
                  compact
                  mode="outlined"
                  accessibilityLabel={`${t.cancelled}. ${transaction.cancel_reason ?? ''}`}
                  style={[styles.cancelled, { borderColor: palette.error }]}
                  textStyle={[styles.cancelledText, { color: palette.error }]}
                >
                  {t.cancelled}
                </Chip>
              </Tooltip>
            ) : null}
          </View>

          {transaction.reference ? (
            <Text
              variant="bodySmall"
              style={{ color: palette.textPrimary }}
              accessibilityLabel={`${tips.reference}: ${transaction.reference}`}
            >
              {transaction.reference}
            </Text>
          ) : null}
        </View>

        <View style={styles.side}>
          <Text
            style={[styles.amount, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.amount}: ${amount}`}
          >
            {amount}
          </Text>
          <View style={styles.actions}>
            {attachmentableType ? (
              <View>
                <IconButton
                  icon="paperclip"
                  size={20}
                  accessibilityLabel={tips.attachments}
                  onPress={() => setAttachOpen(true)}
                />
                {transaction.attachments_count ? (
                  <Badge size={16} style={[styles.badge, { backgroundColor: palette.info }]}>
                    {transaction.attachments_count}
                  </Badge>
                ) : null}
              </View>
            ) : null}
            {renderAction()}
          </View>
        </View>
      </View>

      {costCenters.length > 0 ? (
        <View style={styles.chips} accessibilityLabel={t.costCenters}>
          {shownCostCenters.map((costCenter) => (
            <Chip key={costCenter.id} compact style={styles.chip} textStyle={styles.chipText}>
              {costCenter.name}
            </Chip>
          ))}
          {hiddenCount > 0 ? (
            <Chip
              compact
              style={styles.chip}
              textStyle={styles.chipText}
              accessibilityLabel={t.costCenters}
              onPress={() => setAllCostCenters(true)}
            >
              {format(t.moreCostCenters, { count: hiddenCount })}
            </Chip>
          ) : null}
        </View>
      ) : null}

      {transaction.narration ? (
        <Text
          style={[styles.narration, { color: palette.textSecondary }]}
          accessibilityLabel={`${tips.narration}: ${transaction.narration}`}
        >
          {transaction.narration}
        </Text>
      ) : null}

      {attachmentableType ? (
        <AttachmentForm
          visible={attachOpen}
          onDismiss={() => {
            setAttachOpen(false);
            // The attachment count on this row.
            void queryClient.invalidateQueries({
              queryKey: transactionKeys.all(authOrganization?.organization.id),
            });
          }}
          attachmentable_id={transaction.id}
          attachmentable_type={attachmentableType}
          attachment_name="Transaction"
          attachment_sourceNo={transaction.voucherNo}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
  },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  body: { flex: 1, gap: 3, minWidth: 0 },
  date: { fontFamily: fonts.semiBold, fontSize: 15 },
  numbers: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', rowGap: 4 },
  voucherNo: { fontFamily: fonts.semiBold, fontSize: 14 },
  cancelled: { marginLeft: 8, alignSelf: 'flex-start' },
  cancelledText: { fontSize: 11, lineHeight: 14, marginVertical: 2 },
  side: { alignItems: 'flex-end' },
  amount: { fontFamily: fonts.semiBold, fontSize: 14 },
  actions: { flexDirection: 'row', alignItems: 'center' },
  badge: { position: 'absolute', top: 2, right: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  chip: { alignSelf: 'flex-start', maxWidth: '100%' },
  chipText: { fontSize: 12, marginVertical: 2 },
  narration: { lineHeight: 18 },
});
