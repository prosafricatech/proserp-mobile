import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet } from 'react-native';
import { Checkbox, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import {
  overtimeTypesApi,
  type OvertimeType,
  type OvertimeTypePayload,
} from '../../../api/modules/humanResources/overtimeTypes/services';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import TextField from '../../../components/form/TextField';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';

type Props = {
  overtimeType?: OvertimeType | null;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

type FormValues = {
  name: string;
  code: string;
  multiplier: string; // typed text; yup casts it to a number on submit
  is_taxable: boolean;
  description: string;
};

const t = dictionary.hr.overtimeTypes.form;
const schema = yup.object({
  name: yup.string().required(t.validation.nameRequired).max(255, t.validation.nameMax),
  code: yup.string().max(50, t.validation.codeMax).default(''),
  multiplier: yup
    .number()
    .typeError(t.validation.multiplierNumber)
    .required(t.validation.multiplierRequired)
    .min(1, t.validation.multiplierMin),
  is_taxable: yup.boolean().required(),
  description: yup.string().max(500, t.validation.descriptionMax).default(''),
});

export default function OvertimeTypeForm({ overtimeType, onDismiss, onSaved }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const isEditing = !!overtimeType?.id;

  // Edit opens with a fresh copy of the record, like web EditOvertimeType.
  const detailQuery = useQuery({
    queryKey: ['humanResources', organizationId, 'overtimeTypes', overtimeType?.id],
    queryFn: () => overtimeTypesApi.show(overtimeType!.id),
    enabled: isEditing,
  });
  const record = detailQuery.data ?? overtimeType;

  const { control, handleSubmit, setError } = useForm({
    resolver: yupResolver(schema),
    values: {
      name: record?.name ?? '',
      code: record?.code ?? '',
      multiplier: String(record?.multiplier ?? 1.5),
      is_taxable: record?.is_taxable ?? true,
      description: record?.description ?? '',
    } as unknown as yup.InferType<typeof schema>,
  });

  // ---- Save (add / update) ----
  const mutation = useMutation({
    mutationFn: (values: OvertimeTypePayload) =>
      isEditing
        ? overtimeTypesApi.update({ ...values, id: overtimeType!.id })
        : overtimeTypesApi.create(values),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', organizationId, 'overtimeTypes'],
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
      loading={isEditing && detailQuery.isFetching}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onDismiss}
      onSubmit={() => void handleSubmit((values) => mutation.mutate(values))()}
    >
      <TextField control={control} name="name" label={t.labels.name} />
      <TextField control={control} name="code" label={t.labels.code} />
      <TextField
        control={control}
        name="multiplier"
        label={t.labels.multiplier}
        keyboardType="decimal-pad"
        helper={t.helpers.multiplier}
      />
      <TextField
        control={control}
        name="description"
        label={t.labels.description}
        multiline
        numberOfLines={2}
      />
      <Controller
        control={control}
        name="is_taxable"
        render={({ field: { value, onChange } }) => (
          <Pressable
            style={styles.checkRow}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: !!value }}
            onPress={() => onChange(!value)}
          >
            <Checkbox status={value ? 'checked' : 'unchecked'} />
            <Text style={{ color: palette.textPrimary }}>{t.labels.isTaxable}</Text>
          </Pressable>
        )}
      />
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48 },
});
