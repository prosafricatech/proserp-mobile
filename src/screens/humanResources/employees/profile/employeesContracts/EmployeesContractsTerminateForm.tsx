import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import * as yup from 'yup';
import { employeesContractsApi } from '../../../../../api/modules/humanResources/employeesContracts/services';
import type { EmployeeContract } from '../../../../../api/modules/humanResources/employeesContracts/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import TextField from '../../../../../components/form/TextField';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import HrDecisionDialog from '../../../HrDecisionDialog';

const t = dictionary.hr.employeesContracts;
const common = dictionary.hr.profileSectionsCommon;

const schema = yup.object({
  termination_date: yup.string(),
  remarks: yup.string().max(1000, t.terminate.remarksMax),
});

type FormValues = yup.InferType<typeof schema>;

type Props = {
  contract: EmployeeContract;
  onDismiss: () => void;
  onSaved: (message: string) => void;
};

// Port of live-repo employees/profile/employeesContracts/EmployeesContractsTerminateForm.tsx.
export default function EmployeesContractsTerminateForm({ contract, onDismiss, onSaved }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  // WEB-QUIRK kept: the picker shows today, but the submitted termination_date stays '' until the
  // user actually picks a date (web keeps this display state apart from the form value).
  const [terminationDate, setTerminationDate] = useState<string>(dayjs().format('YYYY-MM-DD'));

  const { control, handleSubmit } = useForm({
    resolver: yupResolver(schema),
    defaultValues: { termination_date: '', remarks: '' } as FormValues,
  });

  // ---- Terminate mutation ----
  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      employeesContractsApi.terminate({
        id: contract.id,
        termination_date: values.termination_date ?? '',
        remarks: values.remarks,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'employeesContracts'],
      });
      onSaved(t.messages.terminated);
      onDismiss();
    },
    // Web shows a fixed message here, not the server's.
    onError: () => setErrorMessage(t.messages.terminateError),
  });

  return (
    <HrDecisionDialog
      title={t.terminate.title}
      cancelLabel={common.cancel}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onDismiss}
      actions={[
        {
          label: t.terminate.button,
          color: palette.error,
          onPress: () => void handleSubmit((values) => mutation.mutate(values))(),
        },
      ]}
    >
      <Text variant="bodyMedium" style={[styles.intro, { color: palette.textSecondary }]}>
        {t.terminate.intro}{' '}
        <Text style={[styles.bold, { color: palette.textPrimary }]}>
          {contract.employee?.first_name} {contract.employee?.last_name}
        </Text>
        {t.terminate.introSuffix}
      </Text>

      <Controller
        control={control}
        name="termination_date"
        render={({ field: { onChange }, fieldState: { error } }) => (
          <DateTimeInput
            label={t.terminate.terminationDate}
            withTime={false}
            value={terminationDate}
            error={error?.message}
            onChange={(next) => {
              // Web's picker ignores clearing: only a picked date updates the value.
              if (!next) return;
              const formatted = dayjs(next).format('YYYY-MM-DD');
              setTerminationDate(formatted);
              onChange(formatted);
            }}
          />
        )}
      />

      <TextField
        control={control}
        name="remarks"
        label={t.terminate.remarks}
        multiline
        numberOfLines={2}
      />
    </HrDecisionDialog>
  );
}

const styles = StyleSheet.create({
  intro: { marginBottom: 16 },
  bold: { fontFamily: fonts.bold },
});
