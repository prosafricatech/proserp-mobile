// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/certificatesTab/
// CertificateInvoiceDialog.tsx: Create Invoice when the organization generates a real Supplier
// Bill for certificates. It collects the bill's due date and supplier reference (both optional)
// instead of a plain yes / no confirm.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../../../../api/client';
import { certificatesApi } from '../../../../../../../api/modules/projectManagement/certificates/services';
import type { Certificate } from '../../../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../../../auth/AuthProvider';
import FormDialog from '../../../../../../../components/common/FormDialog';
import DateTimeInput from '../../../../../../../components/form/DateTimeInput';
import { dictionary, format } from '../../../../../../../i18n';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../../../projectQueries';
import { LineTextField } from './form/LineFields';

const t = dictionary.projectManagement.certificates;

type Props = {
  certificate: Certificate;
  onClose: () => void;
  onNotice: (message: string, isError?: boolean) => void;
};

export default function CertificateInvoiceDialog({ certificate, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();

  // Web clears both fields whenever the dialog opens; mobile mounts it only while it is open.
  const [dueDate, setDueDate] = useState('');
  const [supplierReference, setSupplierReference] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const invoiceMutation = useMutation({
    mutationFn: () =>
      certificatesApi.invoice(certificate.id, {
        due_date: dueDate || undefined,
        supplier_reference: supplierReference || undefined,
      }),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: projectKeys.certificates.all(authOrganization?.organization.id),
      });
      // Web shows the backend's message as it is.
      onNotice(data?.message ?? '');
      onClose();
    },
    onError: (error) => setErrorMessage(getErrorMessage(error, t.invoiceFailed)),
  });

  return (
    <FormDialog
      title={t.createSupplierBill}
      cancelLabel={dictionary.projectManagement.core.common.cancel}
      submitLabel={t.createInvoice}
      submitting={invoiceMutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => invoiceMutation.mutate()}
    >
      <View style={[styles.alert, { borderColor: palette.info }]}>
        <Text style={{ color: palette.textPrimary }}>
          {format(t.invoiceNotice, { certificateNo: certificate.certificateNo ?? '' })}
        </Text>
      </View>
      <View style={styles.field}>
        <DateTimeInput
          label={t.billDueDate}
          value={dueDate || null}
          minDate={certificate.certificate_date ?? null}
          clearLabel={dictionary.processApproval.clearDate}
          onChange={(value) => setDueDate(value ?? '')}
        />
      </View>
      <LineTextField
        label={t.supplierReference}
        value={supplierReference}
        maxLength={20}
        onChange={setSupplierReference}
      />
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  alert: { borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 12 },
  field: { marginBottom: 4 },
});
