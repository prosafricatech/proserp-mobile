import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import {
  payeTaxBandsApi,
  type PayeTaxBand,
  type PayeTaxBandPayload,
} from '../../../api/modules/humanResources/payeTaxBands/services';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import AmountField from '../../../components/form/AmountField';
import DateField from '../../../components/form/DateField';
import TextField from '../../../components/form/TextField';
import { dictionary } from '../../../i18n';

const t = dictionary.hr.payeTaxBands.form;
const v = t.validation;

const toNumber = (value: unknown, originalValue: unknown) =>
  typeof originalValue === 'string' ? parseFloat(originalValue.replace(/,/g, '')) : value;

const schema = yup.object({
  min_income: yup
    .number()
    .typeError(v.minIncomeNumber)
    .required(v.minIncomeRequired)
    .transform(toNumber)
    .min(0, v.minIncomeMin),
  max_income: yup
    .number()
    .nullable()
    .transform((value, originalValue) =>
      originalValue === '' || originalValue === null ? null : toNumber(value, originalValue)
    )
    .min(0, v.maxIncomeMin)
    .optional(),
  rate: yup
    .number()
    .typeError(v.rateNumber)
    .required(v.rateRequired)
    .min(0, v.rateMin)
    .max(1, v.rateMax),
  fixed_tax: yup
    .number()
    .typeError(v.fixedTaxNumber)
    .required(v.fixedTaxRequired)
    .transform(toNumber)
    .min(0, v.fixedTaxMin),
  excess_over: yup
    .number()
    .typeError(v.excessOverNumber)
    .required(v.excessOverRequired)
    .transform(toNumber)
    .min(0, v.excessOverMin),
  effective_from: yup.string().required(v.effectiveFromRequired),
  effective_to: yup.string().nullable().optional(),
});

type FormValues = yup.InferType<typeof schema>;

type Props = {
  payeTaxBand?: PayeTaxBand | null;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

const text = (value?: number | null) =>
  value === null || value === undefined ? '' : String(value);

// Port of live-repo PayeTaxBandForm.
export default function PayeTaxBandForm({ payeTaxBand, onDismiss, onSaved }: Props) {
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const isEditing = !!payeTaxBand?.id;

  const { control, handleSubmit, setError } = useForm({
    resolver: yupResolver(schema),
    defaultValues: {
      min_income: text(payeTaxBand?.min_income),
      max_income: text(payeTaxBand?.max_income),
      rate: text(payeTaxBand?.rate),
      fixed_tax: text(payeTaxBand?.fixed_tax),
      excess_over: text(payeTaxBand?.excess_over),
      effective_from: payeTaxBand?.effective_from || '',
      effective_to: payeTaxBand?.effective_to ?? null,
    } as unknown as FormValues,
  });

  // ---- Save (add / update) ----
  const mutation = useMutation({
    mutationFn: (values: PayeTaxBandPayload) =>
      isEditing
        ? payeTaxBandsApi.update({ ...values, id: payeTaxBand!.id })
        : payeTaxBandsApi.create(values),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'payeTaxBands'],
      });
      onSaved(isEditing ? t.messages.updateSuccess : t.messages.addSuccess);
      onDismiss();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) =>
        setError(field as keyof FormValues, { message })
      );
      setErrorMessage(getErrorMessage(error));
    },
  });

  return (
    <FormDialog
      title={isEditing ? t.titles.edit : t.titles.add}
      cancelLabel={t.buttons.cancel}
      submitLabel={t.buttons.submit}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onDismiss}
      onSubmit={() =>
        void handleSubmit((values) =>
          mutation.mutate({ ...values, id: payeTaxBand?.id } as PayeTaxBandPayload)
        )()
      }
    >
      <AmountField control={control} name="min_income" label={t.labels.minIncome} />
      <AmountField control={control} name="max_income" label={t.labels.maxIncome} />
      <TextField control={control} name="rate" label={t.labels.rate} keyboardType="decimal-pad" />
      <AmountField control={control} name="fixed_tax" label={t.labels.fixedTax} />
      <AmountField control={control} name="excess_over" label={t.labels.excessOver} />
      <DateField control={control} name="effective_from" label={t.labels.effectiveFrom} />
      <DateField control={control} name="effective_to" label={t.labels.effectiveTo} />
    </FormDialog>
  );
}
