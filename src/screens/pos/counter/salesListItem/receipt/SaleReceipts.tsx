import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, IconButton, Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import { posSaleReceiptsApi } from '../../../../../api/modules/pos/sales/receipts/services';
import type { SalesOrder } from '../../../../../api/modules/pos/sales/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import { money } from '../../../../../components/documents/documentHtml';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';
import { useCounter } from '../../CounterProvider';
import { counterKeys } from '../../counterQueries';
import { ReceiptDialog } from './ReceiptDialogs';
import SaleReceiptItemAction from './SaleReceiptItemAction';

const tips = dictionary.tooltips;
const x = dictionary.posExtra.deliveries;

type Props = { sale: SalesOrder; expanded: boolean };

// Port of live-repo pos/counter/salesListItem/receipt/SaleReceipts.tsx: the payments received
// against the sale, plus the Receipt button and dialog web keeps in SalesListItemTabs.tsx. It
// reads the counter here (inside CounterProvider) and hands the counter's ledgers to the
// dialog, which renders in a Portal outside it.
export function SaleReceipts({ sale, expanded }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const { activeCounter } = useCounter();
  const [openReceiptDialog, setOpenReceiptDialog] = useState(false);
  const [notice, setNotice] = useState('');
  const saleId = Number(sale.id);

  // Web ['SaleReceipts', { saleId }]: only while the sale is expanded and this tab is shown
  // (the tabs render this component for the active tab only).
  const receiptsQuery = useQuery({
    queryKey: counterKeys.saleReceipts(authOrganization?.organization.id, saleId),
    queryFn: () => posSaleReceiptsApi.list(saleId),
    enabled: !!expanded,
  });
  const saleReceipts = receiptsQuery.data ?? [];

  // Web SalesListItemTabs: the Receipt button's gate.
  const canReceipt = activeCounter?.id !== 'all' && !!sale.is_receiptable;

  return (
    <View style={styles.container}>
      {canReceipt ? (
        <View style={styles.header}>
          <IconButton
            icon="receipt-text-plus-outline"
            iconColor={palette.primary}
            accessibilityLabel={format(x.receipts.receiptFor, { saleNo: sale.saleNo })}
            onPress={() => setOpenReceiptDialog(true)}
          />
        </View>
      ) : null}

      {receiptsQuery.isLoading ? <ProgressBar indeterminate color={palette.primary} /> : null}

      {receiptsQuery.isError ? (
        <View style={styles.error}>
          <Text style={{ color: palette.error }}>
            {getErrorMessage(receiptsQuery.error, x.common.failed)}
          </Text>
          <Button compact onPress={() => void receiptsQuery.refetch()}>
            {dictionary.shell.retry}
          </Button>
        </View>
      ) : null}

      {saleReceipts.length > 0 ? (
        saleReceipts.map((receipt) => {
          const receiptDate = readableDate(receipt.transaction_date);
          const narration = receipt.narration || x.common.notAvailable;
          const account = receipt.debit_ledger?.name || x.common.notAvailable;
          const amount = money(Number(receipt.amount ?? 0), receipt.currency?.code);
          return (
            <View key={receipt.id} style={[styles.row, { borderColor: palette.divider }]}>
              <View style={styles.line}>
                <Text
                  style={[styles.bold, { color: palette.textPrimary }]}
                  accessibilityLabel={`${tips.receiptNo}: ${receipt.voucherNo}`}
                >
                  {receipt.voucherNo}
                </Text>
                <Text
                  style={{ color: palette.textPrimary }}
                  accessibilityLabel={`${tips.receiptDate}: ${receiptDate}`}
                >
                  {receiptDate}
                </Text>
              </View>
              <Text
                style={{ color: palette.textPrimary }}
                accessibilityLabel={`${tips.narration}: ${narration}`}
              >
                {narration}
              </Text>
              <View style={styles.line}>
                <Text
                  style={[styles.flexText, { color: palette.textPrimary }]}
                  accessibilityLabel={`${tips.account}: ${account}`}
                >
                  {account}
                </Text>
                <Text
                  style={[styles.bold, { color: palette.textPrimary }]}
                  accessibilityLabel={`${tips.amount}: ${amount}`}
                >
                  {amount}
                </Text>
              </View>

              <SaleReceiptItemAction receipt={receipt} saleId={saleId} onNotice={setNotice} />
            </View>
          );
        })
      ) : !receiptsQuery.isLoading && !receiptsQuery.isError ? (
        <View style={[styles.empty, { borderColor: palette.info }]}>
          <Text style={{ color: palette.info }}>{x.receipts.noReceipts}</Text>
        </View>
      ) : null}

      {openReceiptDialog ? (
        <ReceiptDialog
          sale={sale}
          ledgers={activeCounter?.ledgers ?? []}
          onClose={() => setOpenReceiptDialog(false)}
          onNotice={setNotice}
        />
      ) : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  header: { flexDirection: 'row', justifyContent: 'flex-end' },
  error: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  row: { borderTopWidth: 1, paddingTop: 6, gap: 4 },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  bold: { fontFamily: fonts.bold },
  flexText: { flexShrink: 1 },
  empty: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10 },
});
