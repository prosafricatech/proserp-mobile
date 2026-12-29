import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { customerInvoicesApi } from '../../../api/modules/accounts/customerInvoices/services';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import FuelVoucherInvoiceViewer from '../../fuelStations/fuelVoucherInvoices/FuelVoucherInvoiceViewer';
import { customerInvoiceKeys } from './customerInvoiceQueries';

const common = dictionary.accountsExtra.billsInvoices.common;
const t = dictionary.accountsExtra.billsInvoices.customerInvoices;

// Port of live-repo accounts/customerInvoices/FuelVoucherInvoiceDetailsDialog.tsx. Fuel Voucher
// invoices have no on-screen preview of their own: they open straight into the same document
// that is printed from the Fuel Voucher Invoices dialog.
export default function FuelVoucherInvoiceDetailsDialog({
  id,
  onDismiss,
}: {
  id: number;
  onDismiss: () => void;
}) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  // Off: lines of the same product and price are grouped. On: every voucher is listed.
  const [detailed, setDetailed] = useState(false);

  const invoiceQuery = useQuery({
    queryKey: customerInvoiceKeys.fuelVoucherInvoice(authOrganization?.organization?.id, id),
    queryFn: () => customerInvoicesApi.fuelVoucherInvoiceDetails(id),
  });

  if (invoiceQuery.isError) {
    return (
      <FullScreenDialog
        title=""
        closeLabel={common.close}
        onDismiss={onDismiss}
        footer={
          <Button mode="outlined" onPress={onDismiss}>
            {common.close}
          </Button>
        }
      >
        <Text style={[styles.error, { color: palette.error }]}>
          {getErrorMessage(invoiceQuery.error, t.loadFailed)}
        </Text>
      </FullScreenDialog>
    );
  }

  return (
    <FuelVoucherInvoiceViewer
      invoice={invoiceQuery.data}
      detailed={detailed}
      onDetailedChange={setDetailed}
      onDismiss={onDismiss}
    />
  );
}

const styles = StyleSheet.create({
  error: { textAlign: 'center', marginTop: 16 },
});
