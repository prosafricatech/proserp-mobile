import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import React, { useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, ProgressBar, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import { ledgersApi } from '../../../../api/modules/accounts/ledgers/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { SelectInput } from '../../../../components/form/SelectField';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { ledgerGroupsKey, useLedgerGroupOptions } from '../../ledgerGroups/useLedgerGroupOptions';

const g = dictionary.accounts.forms.ledgers.quickGroup;
const v = g.errors.validation;

type FormValues = {
  name: string;
  alias: string;
  parentGroupId: string;
  description: string;
};
const FIELDS: (keyof FormValues)[] = ['name', 'alias', 'parentGroupId', 'description'];

type Props = {
  // Web setOpenQuickAddLedgerGroup(false): back to the quick add ledger fields.
  onClose: () => void;
  // Web snackbars; shown by the quick add ledger dialog around this form.
  onNotice: (message: string) => void;
};

// Port of live-repo accounts/ledgers/forms/AddQuickLedgerGroup.tsx. Like web, it takes the place
// of the quick add ledger fields while it is open and has its own Cancel / Add buttons.
export default function AddQuickLedgerGroup({ onClose, onNotice }: Props) {
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const { options, isLoading } = useLedgerGroupOptions();

  // ---- Options and validation ----
  const parentOptions = useMemo(
    () => options.map((group) => ({ value: String(group.id), label: group.name })),
    [options]
  );
  const schema = useMemo(() => {
    const ids = parentOptions.map((option) => option.value);
    return yup.object({
      name: yup.string().required(v.nameRequired),
      // WEB-QUIRK: web tests oneOf(ids) before required, so an empty parent reports
      // "Please select a group from the given options" instead of "Parent Group is required".
      parentGroupId: yup
        .string()
        .default('')
        .test('from-options', v.selectFromOptions, (value) => ids.includes(value ?? '')),
    });
  }, [parentOptions]);

  const { control, handleSubmit, setValue, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: { name: '', alias: '', parentGroupId: '', description: '' },
  });

  // ---- Save ----
  const storeLedgerGroup = useMutation({
    mutationFn: (values: FormValues) => ledgersApi.storeLedgerGroup(values),
    onSuccess: (data) => {
      if (data?.message) onNotice(data.message);
      onClose();
      void queryClient.invalidateQueries({
        queryKey: ledgerGroupsKey(authOrganization?.organization.id),
      });
    },
    onError: (error) => {
      // Web shows the 400 validation errors under the fields and every other error as a snackbar.
      if (isAxiosError(error) && error.response?.status === 400) {
        const fieldErrors = getFieldErrors(error);
        const shown = FIELDS.filter((field) => fieldErrors[field]);
        shown.forEach((field) => setError(field, { type: 'server', message: fieldErrors[field] }));
        if (shown.length) return;
      }
      onNotice(getErrorMessage(error));
    },
  });

  const submit = handleSubmit((values) => storeLedgerGroup.mutate(values));

  return (
    <View style={styles.section}>
      <Text style={styles.title}>{g.title}</Text>
      {isLoading ? (
        <ProgressBar indeterminate style={styles.progress} />
      ) : (
        <>
          <TextField control={control} name="name" label={g.labels.name} />
          <TextField control={control} name="alias" label={g.labels.alias} />
          <Controller
            control={control}
            name="parentGroupId"
            render={({ field: { value }, fieldState: { error } }) => (
              <SelectInput
                label={g.labels.parentGroup}
                options={parentOptions}
                value={value}
                error={error?.message}
                onChange={(option) =>
                  setValue('parentGroupId', option.value, {
                    shouldDirty: true,
                    shouldValidate: true,
                  })
                }
              />
            )}
          />
          <TextField
            control={control}
            name="description"
            label={g.labels.description}
            multiline
            numberOfLines={2}
          />
          <View style={styles.actions}>
            <Button onPress={onClose} disabled={storeLedgerGroup.isPending}>
              {g.buttons.cancel}
            </Button>
            <Button
              mode="contained"
              loading={storeLedgerGroup.isPending}
              disabled={storeLedgerGroup.isPending}
              onPress={() => void submit()}
            >
              {g.buttons.add}
            </Button>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 4, marginBottom: 8 },
  title: { fontFamily: fonts.semiBold, fontSize: 16, textAlign: 'center', marginBottom: 8 },
  progress: { marginVertical: 16 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
});
