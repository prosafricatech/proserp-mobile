import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import { posSaleInvoicesApi } from '../../../../api/modules/pos/sales/invoices/services';
import type { SalesOrder } from '../../../../api/modules/pos/sales/types';
import { useAuth } from '../../../../auth/AuthProvider';
import { ErrorState } from '../../../../components/common/ScreenState';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { useSaleDetails } from '../counterQueries';
import UnauthorizedDialog from '../UnauthorizedDialog';
import { InvoiceDialogFrame, InvoiceDialogLayout } from './invoice/InvoiceDialogShell';
import { InfoNotice } from './invoice/invoiceParts';
import { useInvoiceKeys } from './invoice/invoiceQueries';
import SaleInvoiceForm from './invoice/SaleInvoiceForm';
import SaleInvoiceItemAction from './invoice/SaleInvoiceItemAction';

const t = dictionary.pos.forms.counter.invoice;
const x = dictionary.posExtra.invoices;
const tips = dictionary.tooltips;

type Props = { sale: SalesOrder; expanded: boolean };

// Port of live-repo pos/counter/salesListItem/SaleInvoices.tsx, plus the "Invoice {saleNo}"
// button and InvoicesDialog that web keeps in SalesListItemTabs.tsx.
export function SaleInvoices({ sale, expanded }: Props) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const keys = useInvoiceKeys();
  const [openInvoiceDialog, setOpenInvoiceDialog] = useState(false);
  const [notice, setNotice] = useState('');
  const saleId = Number(sale.id);

  // Web SalesListItemTabs: the Invoices panel needs accounts personnel and no VFD receipt; the
  // create button also needs an invoiceable sale.
  const accountsPersonnel = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_MASTERS_READ,
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_CREATE,
  ]);
  const showCreateButton = accountsPersonnel && !sale.vfd_receipt && !!sale.is_invoiceable;

  // ---------- query ----------
  const invoicesQuery = useQuery({
    queryKey: keys.saleInvoices(saleId),
    queryFn: () => posSaleInvoicesApi.list(saleId),
    enabled: expanded && !!sale.id,
  });
  const saleInvoices = invoicesQuery.data ?? [];

  return (
    <View style={styles.container}>
      {showCreateButton ? (
        <View style={styles.tabActions}>
          <IconButton
            icon="invoice-text-plus-outline"
            iconColor={palette.primary}
            accessibilityLabel={format(x.invoices.create, { saleNo: sale.saleNo })}
            onPress={() => setOpenInvoiceDialog(true)}
          />
        </View>
      ) : null}

      {invoicesQuery.isLoading ? <ProgressBar indeterminate color={palette.primary} /> : null}

      {saleInvoices.length > 0 ? (
        saleInvoices.map((invoice) => (
          <View key={invoice.id} style={[styles.row, { borderColor: palette.divider }]}>
            <View style={styles.columns}>
              <View style={styles.column}>
                <Text
                  style={[styles.invoiceNo, { color: palette.textPrimary }]}
                  accessibilityLabel={`${tips.invoiceNo}: ${invoice.invoiceNo}`}
                >
                  {invoice.invoiceNo}
                </Text>
                <Text
                  style={{ color: palette.textPrimary }}
                  accessibilityLabel={`${tips.invoiceDate}: ${readableDate(invoice.transaction_date)}`}
                >
                  {readableDate(invoice.transaction_date)}
                </Text>
              </View>
              <View style={styles.column}>
                {invoice.internal_reference ? (
                  <Text
                    style={{ color: palette.textPrimary }}
                    accessibilityLabel={`${tips.internalReference}: ${invoice.internal_reference}`}
                  >
                    {invoice.internal_reference}
                  </Text>
                ) : null}
                {invoice.customer_reference ? (
                  <Text
                    variant="bodySmall"
                    style={{ color: palette.textSecondary }}
                    accessibilityLabel={`${tips.customerReference}: ${invoice.customer_reference}`}
                  >
                    {invoice.customer_reference}
                  </Text>
                ) : null}
              </View>
            </View>
            {invoice.narration ? (
              <Text
                style={{ color: palette.textPrimary }}
                accessibilityLabel={`${tips.narration}: ${invoice.narration}`}
              >
                {invoice.narration}
              </Text>
            ) : null}
            <SaleInvoiceItemAction invoice={invoice} saleId={saleId} onNotice={setNotice} />
          </View>
        ))
      ) : invoicesQuery.isError ? (
        <ErrorState error={invoicesQuery.error} onRetry={() => void invoicesQuery.refetch()} />
      ) : !invoicesQuery.isLoading ? (
        <InfoNotice message={x.invoices.empty} />
      ) : null}

      {/* Web InvoicesDialog, gated with Sales:Edit like web. */}
      {openInvoiceDialog ? (
        checkOrganizationPermission(PERMISSIONS.SALES_EDIT) ? (
          <InvoicesDialog
            sale={sale}
            onClose={() => setOpenInvoiceDialog(false)}
            onSaved={setNotice}
          />
        ) : (
          <UnauthorizedDialog onDismiss={() => setOpenInvoiceDialog(false)} />
        )
      ) : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

// Web InvoicesDialog: GET /pos/sale/{id} fetched again when the dialog opens (web waits while
// isFetching), then the invoice form.
function InvoicesDialog({
  sale,
  onClose,
  onSaved,
}: {
  sale: SalesOrder;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const saleQuery = useSaleDetails(sale.id);
  const ready = !!saleQuery.data && saleQuery.isFetchedAfterMount;

  return (
    <InvoiceDialogFrame onDismiss={onClose}>
      {ready && saleQuery.data ? (
        <SaleInvoiceForm sale={saleQuery.data} onClose={onClose} onSaved={onSaved} />
      ) : (
        <InvoiceDialogLayout
          title={t.title}
          onDismiss={onClose}
          loading={saleQuery.isFetching || !saleQuery.error}
          error={saleQuery.error}
          onRetry={() => void saleQuery.refetch()}
        />
      )}
    </InvoiceDialogFrame>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  tabActions: { flexDirection: 'row', justifyContent: 'flex-end' },
  row: { borderTopWidth: 1, paddingTop: 8, paddingHorizontal: 4, gap: 4 },
  columns: { flexDirection: 'row', gap: 12 },
  column: { flex: 1, gap: 2 },
  invoiceNo: { fontFamily: fonts.bold },
});
