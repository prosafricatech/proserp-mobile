// Port of live-repo payrollPeriods/advances/PayAdvancesDialog.tsx.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { payrollPeriodsApi } from '../../../../api/modules/humanResources/payrollPeriods/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { SelectInput } from '../../../../components/form/SelectField';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import FormDialog from '../../../../components/common/FormDialog';
import { useLedgerOptions } from '../../../accounts/ledgers/forms/useLedgerOptions';

const t = dictionary.hr.payrollPeriods;

type Props = {
  open: boolean;
  onClose: () => void;
  payrollPeriodId: number;
  onSuccess?: () => void;
  // Mobile: web's enqueueSnackbar success message, shown by the owner after close.
  onNotice: (message: string) => void;
};

function PayAdvancesForm({ onClose, payrollPeriodId, onSuccess, onNotice }: Omit<Props, 'open'>) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [creditLedgerId, setCreditLedgerId] = useState(0);
  const [date, setDate] = useState<string | null>(dayjs().toISOString());
  const [errorMessage, setErrorMessage] = useState('');
  // Web LedgerSelect without allowedGroups: every ledger is selectable.
  const ledgerOptions = useLedgerOptions([], true);

  // ---- Pay advances ----
  const { mutate: pay, isPending } = useMutation({
    mutationFn: () =>
      payrollPeriodsApi.payAdvances({
        id: payrollPeriodId,
        credit_ledger_id: creditLedgerId,
        date: date || undefined,
      }),
    onSuccess: (response) => {
      onNotice(response?.message || t.advances.pay.paid);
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
      title={t.advances.pay.title}
      cancelLabel={t.common.cancel}
      submitLabel={t.advances.pay.pay}
      submitting={isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => {
        if (creditLedgerId > 0) pay();
      }}
    >
      <Text variant="bodyMedium" style={{ color: palette.textSecondary, marginBottom: 12 }}>
        {t.advances.pay.intro}
      </Text>
      <SelectInput
        label={t.advances.pay.bankOrCash}
        options={ledgerOptions}
        value={creditLedgerId ? String(creditLedgerId) : ''}
        onChange={(option) => setCreditLedgerId(Number(option.value) || 0)}
      />
      <DateTimeInput label={t.advances.paymentDateTime} value={date} onChange={setDate} />
    </FormDialog>
  );
}

// Web resets the date in an effect each time the dialog opens; mobile mounts the form only while
// open, so every opening starts fresh.
export default function PayAdvancesDialog({ open, ...props }: Props) {
  return open ? <PayAdvancesForm {...props} /> : null;
}
