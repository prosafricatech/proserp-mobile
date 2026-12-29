import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { View } from 'react-native';
import { TextInput } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../api/client';
import {
  loanRequestsApi,
  type HrLoanRequest,
  type HrLoanRequestPayload,
} from '../../../api/modules/humanResources/loanRequests/services';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import DateTimeInput from '../../../components/form/DateTimeInput';
import NumberInput from '../../../components/form/NumberInput';
import { dictionary } from '../../../i18n';
import EmployeeSelector from '../employees/EmployeeSelector';
import LoanRecoveryFields from './LoanRecoveryFields';

const t = dictionary.hr.loanRequests;

type Values = Required<Omit<HrLoanRequestPayload, 'installments'>> & { installments: string };
type Field = keyof Values;

const schema = yup.object({
  employee_id: yup.number().nullable().required(t.form.errors.selectEmployee),
  amount: yup
    .number()
    .nullable()
    .required(t.form.errors.enterAmount)
    .min(0, t.form.errors.amountMin)
    .typeError(t.form.errors.amountNumber),
  recovery_mode: yup.string().oneOf(['installments', 'fixed_amount']).required(),
  installments: yup.string().when('recovery_mode', {
    is: 'installments',
    then: (rule) => rule.required(t.form.errors.enterInstallments),
    otherwise: (rule) => rule.nullable(),
  }),
  installment_amount_requested: yup
    .number()
    .nullable()
    .when('recovery_mode', {
      is: 'fixed_amount',
      then: (rule) =>
        rule
          .required(t.form.errors.enterFlatAmount)
          .max(yup.ref('amount'), t.form.errors.cannotExceedRequested),
      otherwise: (rule) => rule.nullable(),
    }),
  reason: yup.string().nullable(),
  requested_at: yup.string().nullable(),
  recovery_start_date: yup.string().nullable(),
});

type Props = {
  loan?: HrLoanRequest | null;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo humanResources/loanRequests/LoanRequestsForm.tsx (HR creates a loan for
// any employee, or the creator edits it while still in review).
export default function LoanRequestsForm({ loan = null, onClose, onNotice }: Props) {
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const isEditing = !!loan?.id;
  const [values, setValues] = useState<Values>({
    employee_id: loan?.employee_id ?? null,
    amount: loan?.amount ?? null,
    recovery_mode: loan?.recovery_mode ?? 'installments',
    installments: loan?.installments ? String(loan.installments) : '',
    installment_amount_requested: loan?.installment_amount_requested ?? null,
    reason: loan?.reason ?? '',
    requested_at: loan?.requested_at || dayjs().format('YYYY-MM-DD'),
    recovery_start_date: loan?.recovery_start_date ?? null,
  });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [errorMessage, setErrorMessage] = useState('');

  const change = <K extends Field>(field: K, value: Values[K]) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  // ---- Save mutation ----
  const mutation = useMutation({
    mutationFn: (payload: HrLoanRequestPayload) =>
      isEditing
        ? loanRequestsApi.update({ id: loan!.id, ...payload })
        : loanRequestsApi.create(payload),
    onSuccess: () => {
      onNotice(isEditing ? t.form.messages.updated : t.form.messages.added);
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'loanRequests'],
      });
      onClose();
    },
    onError: (error) => setErrorMessage(getErrorMessage(error, t.common.somethingWentWrong)),
  });

  const submit = () => {
    try {
      schema.validateSync(values, { abortEarly: false });
    } catch (error) {
      if (error instanceof yup.ValidationError) {
        const next: Partial<Record<Field, string>> = {};
        error.inner.forEach((issue) => {
          const key = issue.path as Field;
          if (key && !next[key]) next[key] = issue.message;
        });
        setErrors(next);
      }
      return;
    }
    mutation.mutate(values);
  };

  return (
    <FormDialog
      title={isEditing ? t.form.title.edit : t.form.title.create}
      cancelLabel={t.common.cancel}
      submitLabel={isEditing ? t.form.buttons.update : t.form.buttons.create}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={submit}
    >
      <EmployeeSelector
        value={values.employee_id}
        error={errors.employee_id}
        onChange={(employee) => change('employee_id', employee?.id ?? null)}
      />
      <NumberInput
        label={t.common.amount}
        value={values.amount}
        error={errors.amount}
        onChange={(value) => change('amount', value)}
      />
      <LoanRecoveryFields
        recoveryMode={values.recovery_mode}
        onRecoveryModeChange={(mode) => change('recovery_mode', mode)}
        installments={values.installments}
        onInstallmentsChange={(value) => change('installments', value)}
        installmentsLabel={t.form.labels.installments}
        installmentsError={errors.installments}
        fixedAmount={values.installment_amount_requested}
        onFixedAmountChange={(value) => change('installment_amount_requested', value)}
        fixedAmountError={errors.installment_amount_requested}
        recoveryStartDate={values.recovery_start_date}
        onRecoveryStartDateChange={(value) => change('recovery_start_date', value)}
        beforeRecoveryStart={
          <DateTimeInput
            label={t.form.labels.requestDate}
            withTime={false}
            value={values.requested_at}
            onChange={(value) =>
              change('requested_at', value ? dayjs(value).format('YYYY-MM-DD') : null)
            }
          />
        }
      />
      <View>
        <TextInput
          mode="outlined"
          label={t.form.labels.reason}
          multiline
          numberOfLines={2}
          value={values.reason ?? ''}
          onChangeText={(text) => change('reason', text)}
        />
      </View>
    </FormDialog>
  );
}
