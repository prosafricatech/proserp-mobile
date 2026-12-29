import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Appbar, Button, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { transactionKeys } from '../transactionHelpers';
import { paymentHtml } from './paymentHtml';
import PaymentOnScreenPreview from './PaymentOnScreenPreview';
import { fetchPaymentDetails } from './paymentTypes';
import {
  collapseSalaryPaymentItems,
  EmployeeLinesSwitch,
  localizedSalaryDescription,
} from './PayrollPaymentLinesSwitch';

// The payment voucher dialog: web PaymentItemAction's DocumentDialog ("View") and
// PaymentPreviewDialog share it. GET /accounts/payments/{id} is shown on screen first; the PDF
// button (web FileExportGrid exportPdf) opens PaymentPDF in the document viewer. Salary payments
// get the "Employee-wise lines" switch.

const t = dictionary.accountsExtra.transactions.paymentPreview;

type Props = {
  paymentId: number;
  // Shown as the title until the payment loads.
  voucherNo?: string;
  onClose: () => void;
};

export default function PaymentDocumentDialog({ paymentId, voucherNo, onClose }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const [showPdf, setShowPdf] = useState(false);
  const [showEmployeeLines, setShowEmployeeLines] = useState(false);

  // Seeing a voucher number elsewhere (e.g. on a Purchase Bill) doesn't by itself mean the
  // viewer can see the payment: gate it like the Payments list's own View action.
  const canView = checkOrganizationPermission([
    PERMISSIONS.ACCOUNTS_TRANSACTIONS_READ,
    PERMISSIONS.PAYMENTS_READ,
  ]);

  const paymentQuery = useQuery({
    queryKey: transactionKeys.payment(organization?.id, paymentId),
    queryFn: () => fetchPaymentDetails(paymentId),
    enabled: canView,
    // Web reads the voucher fresh every time it opens.
    refetchOnMount: 'always',
  });
  const payment = paymentQuery.data;

  const onScreenVoucher = payment
    ? showEmployeeLines
      ? payment
      : collapseSalaryPaymentItems(payment, localizedSalaryDescription)
    : null;
  const pdfVoucher = payment
    ? showEmployeeLines
      ? payment
      : collapseSalaryPaymentItems(payment)
    : null;

  const errorText = !canView
    ? t.noPermission
    : paymentQuery.isError
      ? getErrorMessage(paymentQuery.error, t.loadFailed)
      : null;

  return (
    <FullScreenDialog
      title={payment?.voucherNo ?? voucherNo ?? t.title}
      closeLabel={t.close}
      onDismiss={onClose}
      loading={canView && paymentQuery.isFetching}
      actions={
        <Appbar.Action
          icon="file-pdf-box"
          accessibilityLabel={t.pdf}
          disabled={!payment}
          onPress={() => setShowPdf(true)}
        />
      }
      footer={
        <Button mode="outlined" onPress={onClose}>
          {t.close}
        </Button>
      }
    >
      {errorText ? <Text style={[styles.error, { color: palette.error }]}>{errorText}</Text> : null}

      {payment?.payroll_salary_payment ? (
        <EmployeeLinesSwitch checked={showEmployeeLines} onChange={setShowEmployeeLines} />
      ) : null}
      {!errorText && onScreenVoucher && organization ? (
        <PaymentOnScreenPreview payment={onScreenVoucher} organization={organization} />
      ) : null}

      {showPdf && pdfVoucher && organization ? (
        <DocumentViewer
          title={pdfVoucher.voucherNo}
          fileName={pdfVoucher.voucherNo}
          html={paymentHtml(pdfVoucher, organization)}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  error: { textAlign: 'center', marginTop: 16 },
});
