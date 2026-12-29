import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Switch, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import {
  publicHolidaysApi,
  type PublicHoliday,
  type PublicHolidayPayload,
} from '../../../api/modules/humanResources/publicHolidays/services';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import DateField from '../../../components/form/DateField';
import TextField from '../../../components/form/TextField';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';

type Props = {
  publicHoliday?: PublicHoliday | null;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

type FormValues = {
  name: string;
  date: string;
  is_paid: boolean;
};

const t = dictionary.hr.publicHolidays.form;
// Web's date picker shows "This field is required" whatever the schema message says.
const schema = yup.object({
  name: yup.string().required(t.errors.nameRequired).max(255),
  date: yup.string().required(t.errors.fieldRequired),
  is_paid: yup.boolean().required(),
});

export default function PublicHolidayForm({ publicHoliday, onDismiss, onSaved }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const isEditing = !!publicHoliday?.id;

  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver: yupResolver(schema),
    defaultValues: {
      name: publicHoliday?.name ?? '',
      date: publicHoliday?.date ?? '',
      is_paid: publicHoliday?.is_paid ?? true,
    },
  });

  // ---- Save (add / update) ----
  const mutation = useMutation({
    mutationFn: (values: PublicHolidayPayload) =>
      isEditing
        ? publicHolidaysApi.update({ ...values, id: publicHoliday!.id })
        : publicHolidaysApi.create(values),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'publicHolidays'],
      });
      onSaved(isEditing ? t.messages.updated : t.messages.added);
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
      title={isEditing ? t.editTitle : t.addTitle}
      cancelLabel={t.buttons.cancel}
      submitLabel={t.buttons.submit}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onDismiss}
      onSubmit={() => void handleSubmit((values) => mutation.mutate(values))()}
    >
      <TextField control={control} name="name" label={t.labels.name} />
      <DateField control={control} name="date" label={t.labels.date} />
      <Controller
        control={control}
        name="is_paid"
        render={({ field: { value, onChange } }) => (
          <View style={styles.switchRow}>
            <Switch value={value} onValueChange={onChange} accessibilityLabel={t.labels.isPaid} />
            <Text style={{ color: palette.textPrimary }}>{t.labels.isPaid}</Text>
          </View>
        )}
      />
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
});
