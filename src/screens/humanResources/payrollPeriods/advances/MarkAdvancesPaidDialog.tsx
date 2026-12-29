// Port of live-repo payrollPeriods/advances/MarkAdvancesPaidDialog.tsx.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Text, TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { payrollPeriodsApi } from '../../../../api/modules/humanResources/payrollPeriods/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import FormDialog from '../../../../components/common/FormDialog';

const t = dictionary.hr.payrollPeriods;

type Props = {
  open: boolean;
  onClose: () => void;
  payrollPeriodId: number;
  onSuccess?: () => void;
  // Mobile: web's enqueueSnackbar success message, shown by the owner after close.
  onNotice: (message: string) => void;
};

/**
 * The no-Accounts-org path — records that a period's advances were paid by hand (cash, mobile
 * money, a transfer made outside the system), with no Payment/Journal.
 */
function MarkAdvancesPaidForm({
  onClose,
  payrollPeriodId,
  onSuccess,
  onNotice,
}: Omit<Props, 'open'>) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [reference, setReference] = useState('');
  const [date, setDate] = useState<string | null>(dayjs().toISOString());
  const [errorMessage, setErrorMessage] = useState('');

  // ---- Mark advances paid ----
  const { mutate: markPaid, isPending } = useMutation({
    mutationFn: () =>
      payrollPeriodsApi.markAdvancesPaid({
        id: payrollPeriodId,
        reference: reference || undefined,
        date: date || undefined,
      }),
    onSuccess: (response) => {
      onNotice(response?.message || t.advances.markPaid.marked);
      void queryClient.invalidateQueries({
        queryKey: [
          'humanResources',
          authOrganization?.organization.id,
          'payrollPeriods',
          'advances',
          payrollPeriodId,
        ],
      });
      onSuccess?.();
      onClose();
    },
    onError: (error) => setErrorMessage(getErrorMessage(error)),
  });

  return (
    <FormDialog
      title={t.advances.markPaid.title}
      cancelLabel={t.common.cancel}
      submitLabel={t.advances.markPaid.button}
      submitting={isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => markPaid()}
    >
      <Text variant="bodyMedium" style={{ color: palette.textSecondary, marginBottom: 12 }}>
        {t.advances.markPaid.intro}
      </Text>
      <TextInput
        mode="outlined"
        label={t.advances.markPaid.reference}
        placeholder={t.advances.markPaid.referencePlaceholder}
        multiline
        numberOfLines={2}
        value={reference}
        onChangeText={setReference}
        style={{ marginBottom: 12 }}
      />
      <DateTimeInput label={t.advances.paymentDateTime} value={date} onChange={setDate} />
    </FormDialog>
  );
}

// Web resets the fields in an effect each time the dialog opens; mobile mounts the form only
// while open, so every opening starts fresh.
export default function MarkAdvancesPaidDialog({ open, ...props }: Props) {
  return open ? <MarkAdvancesPaidForm {...props} /> : null;
}
