import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import { posSaleAdjustmentsApi } from '../../../../api/modules/pos/sales/adjustments/services';
import type { SalesOrder } from '../../../../api/modules/pos/sales/types';
import { ErrorState } from '../../../../components/common/ScreenState';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { InfoNotice } from './invoice/invoiceParts';
import { currencyAmount, useInvoiceKeys } from './invoice/invoiceQueries';
import SaleAdjustmentAction from './invoice/saleAdjustment/SaleAdjustmentAction';

const a = dictionary.pos.forms.counter.adjustment;
const x = dictionary.posExtra.invoices;
const tips = dictionary.tooltips;

type Props = { sale: SalesOrder; expanded: boolean };

// Port of live-repo pos/counter/salesListItem/SaleAdjustments.tsx: the debit and credit notes
// of the sale's invoices.
export function SaleAdjustments({ sale, expanded }: Props) {
  const { palette } = useAppTheme();
  const keys = useInvoiceKeys();
  const [notice, setNotice] = useState('');
  const saleId = Number(sale.id);

  // ---------- query ----------
  const adjustmentsQuery = useQuery({
    queryKey: keys.saleAdjustments(saleId),
    queryFn: () => posSaleAdjustmentsApi.listForSale(saleId),
    enabled: expanded && !!sale.id,
  });
  const saleAdjustments = adjustmentsQuery.data ?? [];

  return (
    <View style={styles.container}>
      {adjustmentsQuery.isLoading ? <ProgressBar indeterminate color={palette.primary} /> : null}

      {saleAdjustments.length ? (
        saleAdjustments.map((adjustment, index) => {
          const typeLabel = adjustment.type === 'debit' ? a.noteTypes.debit : a.noteTypes.credit;
          const amount = currencyAmount(adjustment.amount, adjustment.currency?.code);
          return (
            <View
              key={`${adjustment.id}-${index}`}
              style={[styles.row, { borderColor: palette.divider }]}
            >
              <View style={styles.columns}>
                <View style={styles.column}>
                  <Text
                    style={{ color: palette.textPrimary }}
                    accessibilityLabel={`${tips.transactionDate}: ${readableDate(adjustment.transaction_date)}`}
                  >
                    {readableDate(adjustment.transaction_date)}
                  </Text>
                  <Text
                    style={{ color: palette.textPrimary }}
                    accessibilityLabel={`${tips.type}: ${typeLabel}`}
                  >
                    {typeLabel}
                  </Text>
                  <Text
                    style={[styles.number, { color: palette.textPrimary }]}
                    accessibilityLabel={`${tips.adjustmentNo}: ${adjustment.adjustmentableNo}`}
                  >
                    {adjustment.adjustmentableNo}
                  </Text>
                </View>
                <Text
                  style={[styles.amount, { color: palette.textPrimary }]}
                  accessibilityLabel={`${tips.amount}: ${amount}`}
                >
                  {amount}
                </Text>
              </View>
              {adjustment.narration ? (
                <Text
                  style={{ color: palette.textPrimary }}
                  accessibilityLabel={`${tips.narration}: ${adjustment.narration}`}
                >
                  {adjustment.narration}
                </Text>
              ) : null}
              <SaleAdjustmentAction adjustment={adjustment} saleId={saleId} onNotice={setNotice} />
            </View>
          );
        })
      ) : adjustmentsQuery.isError ? (
        <ErrorState
          error={adjustmentsQuery.error}
          onRetry={() => void adjustmentsQuery.refetch()}
        />
      ) : !adjustmentsQuery.isLoading ? (
        <InfoNotice message={x.adjustments.empty} />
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
  container: { gap: 8, paddingTop: 4 },
  row: { borderTopWidth: 1, paddingTop: 8, paddingHorizontal: 4, gap: 4 },
  columns: { flexDirection: 'row', gap: 12 },
  column: { flex: 1, gap: 2 },
  number: { fontFamily: fonts.medium },
  amount: { fontFamily: fonts.semiBold, textAlign: 'right' },
});
