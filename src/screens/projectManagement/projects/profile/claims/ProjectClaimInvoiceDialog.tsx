import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import { claimsApi } from '../../../../../api/modules/projectManagement/claims/services';
import type {
  Claim,
  ClaimInvoicePayload,
} from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import TextField from '../../../../../components/form/TextField';
import { dictionary, format } from '../../../../../i18n';
import { useTermsAndInstructions } from '../../../../pos/counter/salesListItem/invoice/invoiceQueries';
import TermsAndInstructionsField from '../../../../pos/counter/salesListItem/invoice/TermsAndInstructionsField';
import { projectKeys } from '../../../projectQueries';
import ClaimAlert from './ClaimAlert';

const c = dictionary.projectManagement.claims;
const t = c.invoice;
const clearDateLabel = dictionary.projectManagement.core.documentFilters.clearDate;

type FormValues = {
  due_date: string | null;
  customer_reference: string;
  terms_and_instructions: string;
};

type Props = {
  claim: Claim;
  onClose: () => void;
  onNotice: (message: string, isError?: boolean) => void;
};

// Port of live-repo projectManagement/projects/profile/claims/ProjectClaimInvoiceDialog.tsx: the
// Customer Invoice's due date, customer reference and terms, asked before invoicing a claim when
// the organization generates real invoices for claims. Mounted only while open, so it starts
// empty each time (web clears it when it opens).
export default function ProjectClaimInvoiceDialog({ claim, onClose, onNotice }: Props) {
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const termsQuery = useTermsAndInstructions();
  const [errorMessage, setErrorMessage] = useState('');

  const { control, setValue, handleSubmit } = useForm<FormValues>({
    defaultValues: { due_date: null, customer_reference: '', terms_and_instructions: '' },
  });
  const dueDate = useWatch({ control, name: 'due_date' });

  // ---------- Invoice mutation ----------
  const invoiceClaim = useMutation({
    mutationFn: (body: ClaimInvoicePayload) => claimsApi.invoice(claim.id, body),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: projectKeys.claims.all(organizationId) });
      if (data?.message) onNotice(data.message);
      onClose();
    },
    // Web shows the error and keeps the dialog open.
    onError: (error) => setErrorMessage(getErrorMessage(error, c.actions.invoiceFailed)),
  });

  const submit = () =>
    void handleSubmit((values) =>
      invoiceClaim.mutate({
        due_date: values.due_date || undefined,
        customer_reference: values.customer_reference || undefined,
        terms_and_instructions: values.terms_and_instructions || undefined,
      })
    )();

  return (
    <FullScreenDialog
      title={t.title}
      closeLabel={c.common.cancel}
      onDismiss={onClose}
      dismissable={!invoiceClaim.isPending}
      notice={errorMessage}
      onNoticeDismiss={() => setErrorMessage('')}
      footer={
        <>
          <Button onPress={onClose} disabled={invoiceClaim.isPending}>
            {c.common.cancel}
          </Button>
          <Button
            mode="contained"
            loading={invoiceClaim.isPending}
            disabled={invoiceClaim.isPending}
            onPress={submit}
          >
            {t.createInvoice}
          </Button>
        </>
      }
    >
      <ClaimAlert severity="info" message={format(t.notice, { claimNo: claim.claimNo ?? '' })} />
      <DateTimeInput
        label={t.dueDate}
        value={dueDate}
        minDate={claim.claim_date || null}
        clearLabel={clearDateLabel}
        onChange={(value) => setValue('due_date', value)}
      />
      <TextField control={control} name="customer_reference" label={t.customerReference} />
      <TermsAndInstructionsField
        control={control}
        name="terms_and_instructions"
        label={t.termsAndInstructions}
        suggestions={termsQuery.data ?? []}
      />
    </FullScreenDialog>
  );
}
