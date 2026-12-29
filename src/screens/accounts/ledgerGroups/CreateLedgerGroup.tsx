import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import React, { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Card, ProgressBar, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import {
  ledgersApi,
  type LedgerGroup,
  type LedgerGroupSavePayload,
} from '../../../api/modules/accounts/ledgers/services';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import { SelectInput } from '../../../components/form/SelectField';
import TextField from '../../../components/form/TextField';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { invalidateLedgerQueries } from '../ledgers/ledgerQueries';
import { useLedgerGroupOptions } from './useLedgerGroupOptions';

const t = dictionary.accounts.forms.ledgerGroups.form;
const v = t.errors.validation;

type FormValues = {
  name: string;
  alias: string;
  parentGroupId: string;
  code: string;
  description: string;
};
const FIELDS: (keyof FormValues)[] = ['name', 'alias', 'parentGroupId', 'code', 'description'];

type Props = {
  // The tree node being edited; omitted for the create card.
  ledgerGroup?: LedgerGroup;
  // Web setOpenEdit(false).
  onClose?: () => void;
  // Web success snackbar; the page shows it (the edit dialog closes).
  onNotice: (message: string) => void;
};

// Port of live-repo accounts/ledgerGroups/CreateLedgerGroup.tsx: the create card on the Ledger
// Groups page, and the same form in a dialog when a tree node is edited.
export default function CreateLedgerGroup({ ledgerGroup, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const { options: ledgerGroups, isLoading } = useLedgerGroupOptions();
  const [notice, setNotice] = useState('');

  // ===== Options and validation =====
  // Web: editing keeps the parents of the group's own nature; creating offers every group.
  const parentOptions = useMemo(
    () =>
      ledgerGroups
        .filter((group) => !ledgerGroup || group.nature_id === ledgerGroup.nature_id)
        .map((group) => ({ value: String(group.id), label: group.name })),
    [ledgerGroups, ledgerGroup]
  );
  const schema = useMemo(() => {
    const ids = ledgerGroups.map((group) => String(group.id));
    return yup.object({
      name: yup.string().required(v.nameRequired),
      // WEB-QUIRK: web tests oneOf(ids) before required, so an empty parent reports
      // "select a value from the given options" instead of "Parent Group is required".
      parentGroupId: yup
        .string()
        .default('')
        .test('from-options', v.selectFromOptions, (value) => ids.includes(value ?? '')),
    });
  }, [ledgerGroups]);

  // ===== Form =====
  const parentGroup = ledgerGroups.find((group) => group.id === ledgerGroup?.ledger_group_id);
  const { control, handleSubmit, setValue, setError, reset } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      name: ledgerGroup?.name ?? '',
      alias: ledgerGroup?.alias ?? '',
      parentGroupId: parentGroup ? String(parentGroup.id) : '',
      code: ledgerGroup?.code ?? '',
      description: ledgerGroup?.description ?? '',
    },
  });

  const toPayload = (values: FormValues): LedgerGroupSavePayload => ({
    id: ledgerGroup?.id || null,
    name: values.name,
    alias: values.alias,
    parentGroupId: values.parentGroupId,
    // Web keeps the code null until something is typed.
    code: values.code === '' ? null : values.code,
    description: values.description,
  });

  // ===== Save =====
  const onError = (error: unknown) => {
    // Web shows the 400 validation errors under the fields and every other error as a snackbar.
    if (isAxiosError(error) && error.response?.status === 400) {
      const fieldErrors = getFieldErrors(error);
      const shown = FIELDS.filter((field) => fieldErrors[field]);
      shown.forEach((field) => setError(field, { type: 'server', message: fieldErrors[field] }));
      if (shown.length) return;
    }
    const message = getErrorMessage(error);
    if (ledgerGroup) setNotice(message);
    else onNotice(message);
  };

  const storeLedgerGroup = useMutation({
    mutationFn: (values: FormValues) => ledgersApi.storeLedgerGroup(toPayload(values)),
    onSuccess: (data) => {
      if (data?.message) onNotice(data.message);
      reset();
      invalidateLedgerQueries(queryClient, organizationId);
    },
    onError,
  });

  const updateLedgerGroup = useMutation({
    mutationFn: (values: FormValues) =>
      ledgersApi.updateLedgerGroup({ ...toPayload(values), id: ledgerGroup?.id as number }),
    onSuccess: (data) => {
      if (data?.message) onNotice(data.message);
      invalidateLedgerQueries(queryClient, organizationId);
      onClose?.();
    },
    onError,
  });

  const saving = storeLedgerGroup.isPending || updateLedgerGroup.isPending;
  const submit = handleSubmit((values) =>
    ledgerGroup ? updateLedgerGroup.mutate(values) : storeLedgerGroup.mutate(values)
  );

  const fields = (
    <>
      <TextField control={control} name="name" label={t.labels.name} />
      <TextField control={control} name="alias" label={t.labels.alias} />
      <Controller
        control={control}
        name="parentGroupId"
        render={({ field: { value }, fieldState: { error } }) => (
          <SelectInput
            label={t.labels.parentGroup}
            options={parentOptions}
            value={value}
            error={error?.message}
            onChange={(option) =>
              setValue('parentGroupId', option.value, { shouldValidate: true, shouldDirty: true })
            }
          />
        )}
      />
      <TextField control={control} name="code" label={t.labels.code} />
      <TextField
        control={control}
        name="description"
        label={t.labels.description}
        multiline
        numberOfLines={2}
      />
    </>
  );

  if (ledgerGroup) {
    return (
      <FormDialog
        title={t.title.edit}
        cancelLabel={t.buttons.cancel}
        submitLabel={t.buttons.submit}
        submitting={saving}
        errorMessage={notice}
        onErrorDismiss={() => setNotice('')}
        onDismiss={() => onClose?.()}
        onSubmit={() => void submit()}
      >
        {fields}
      </FormDialog>
    );
  }

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <Text style={[styles.title, { color: palette.textPrimary }]}>{t.title.create}</Text>
        {isLoading ? (
          <ProgressBar indeterminate color={palette.primary} />
        ) : (
          <>
            {fields}
            <View style={styles.actions}>
              <Button
                mode="contained"
                loading={saving}
                disabled={saving}
                onPress={() => void submit()}
              >
                {t.buttons.submit}
              </Button>
            </View>
          </>
        )}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 12 },
  content: { gap: 8 },
  title: { fontFamily: fonts.semiBold, fontSize: 18, marginBottom: 4 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end' },
});
