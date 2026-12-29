import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import {
  ledgersApi,
  type CreatedLedger,
  type LedgerPayload,
} from '../../../../api/modules/accounts/ledgers/services';
import { useAuth } from '../../../../auth/AuthProvider';
import FormDialog from '../../../../components/common/FormDialog';
import AmountField from '../../../../components/form/AmountField';
import { costCenterOptions } from '../../../../components/form/costCenterOptions';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import TextField from '../../../../components/form/TextField';
import { dictionary } from '../../../../i18n';
import { useLedgerGroupOptions } from '../../ledgerGroups/useLedgerGroupOptions';
import { invalidateLedgerQueries } from '../ledgerQueries';
import AddQuickLedgerGroup from './AddQuickLedgerGroup';

const t = dictionary.accounts.forms.ledgers.form;
const v = t.errors.validation;
const extra = dictionary.accountsExtra.ledgers;
const tips = dictionary.tooltips;

// Natures whose top-level group may take ledgers directly (web keeps [3, 4] in the list).
const TOP_LEVEL_NATURES = [3, 4];

export type QuickAddLedgerType = 'credit' | 'debit';

// Web LedgerSelect shows a quick-added ledger as its value even when the ledger is outside the
// select's allowed groups or the options have not reloaded yet; callers add it the same way.
export function withAddedLedger(options: SelectOption[], added: CreatedLedger | null) {
  if (!added || options.some((option) => option.value === String(added.id))) return options;
  return [...options, { value: String(added.id), label: added.name }];
}

type FormValues = {
  name: string;
  ledger_group_id: string;
  alias: string;
  code: string;
  cost_center_id: string;
  opening_balance: string;
  description: string;
};
const FIELDS: (keyof FormValues)[] = [
  'name',
  'ledger_group_id',
  'alias',
  'code',
  'cost_center_id',
  'opening_balance',
  'description',
];

const schema = yup.object({
  name: yup.string().required(v.nameRequired),
  ledger_group_id: yup.string().required(v.groupRequired),
  // Web yup.number().min(0); the amount field only lets digits and one dot through.
  opening_balance: yup
    .number()
    .transform((value, original) => (original === '' || original == null ? undefined : value))
    .min(0)
    .optional(),
});

type Props = {
  // Web ledgerType: the side the opening balance is posted on.
  ledgerType: QuickAddLedgerType;
  heading?: string;
  // Web toggleOpen(false).
  onClose: () => void;
  // Web setAddedLedger: the caller selects the new ledger.
  onAdded?: (ledger: CreatedLedger) => void;
  // Web success snackbar; the caller shows it because this dialog closes.
  onNotice?: (message: string) => void;
};

// Port of live-repo accounts/ledgers/forms/QuickAddLedger.tsx (with LedgerGroupProvider), opened
// as a full-screen form over the calling form. Web's optional `ledger` prop is left out because
// no web caller passes it.
export default function QuickAddLedger({ ledgerType, heading, onClose, onAdded, onNotice }: Props) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState('');
  const [groupFormOpen, setGroupFormOpen] = useState(false);
  const { options: ledgerGroups } = useLedgerGroupOptions();

  // ---- Options ----
  // Web: every group except the top-level nature groups, apart from natures 3 and 4.
  const groupOptions = useMemo(
    () =>
      ledgerGroups
        .filter(
          (group) => group.id !== group.nature_id || TOP_LEVEL_NATURES.includes(group.nature_id)
        )
        .map((group) => ({ value: String(group.id), label: group.name })),
    [ledgerGroups]
  );
  const costCenterChoices = useMemo(
    () => costCenterOptions(authOrganization?.costCenters ?? []),
    [authOrganization?.costCenters]
  );

  const { control, handleSubmit, setValue, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      name: '',
      ledger_group_id: '',
      alias: '',
      code: '',
      cost_center_id: '',
      opening_balance: '',
      description: '',
    },
  });

  // ---- Add ----
  const addLedger = useMutation({
    mutationFn: (values: FormValues) => {
      const payload: LedgerPayload = {
        name: values.name,
        alias: values.alias,
        code: values.code,
        description: values.description,
        ledger_group_id: Number(values.ledger_group_id),
        // WEB-QUIRK: the side always follows the caller's ledger type and the balance date is
        // always "now", whatever the organization's recording start date is.
        opening_balance_side: ledgerType === 'credit' ? 'credit' : 'debit',
        as_at: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      };
      if (values.opening_balance !== '' && values.opening_balance != null) {
        payload.opening_balance = Number(values.opening_balance);
      }
      if (values.cost_center_id) payload.cost_center_id = Number(values.cost_center_id);
      return ledgersApi.add(payload);
    },
    onSuccess: (data) => {
      if (data?.ledger) onAdded?.(data.ledger);
      // Web invalidates ['ledgers-list'] and ['ledgerOptions'] (one key there); mobile caches
      // ledger options per module, so this refreshes each of them with the Ledgers list.
      invalidateLedgerQueries(queryClient, organizationId);
      onNotice?.(t.messages.createSuccess);
      onClose();
    },
    onError: (error) => {
      // Web shows the 400 validation errors under the fields and every other error as a snackbar.
      if (isAxiosError(error) && error.response?.status === 400) {
        const fieldErrors = getFieldErrors(error);
        const shown = FIELDS.filter((field) => fieldErrors[field]);
        shown.forEach((field) => setError(field, { type: 'server', message: fieldErrors[field] }));
        if (shown.length) return;
      }
      setNotice(getErrorMessage(error, t.messages.somethingWentWrong));
    },
  });

  const submit = handleSubmit((values) => addLedger.mutate(values));

  return (
    <FormDialog
      title={heading ?? (ledgerType === 'credit' ? t.title.quickAddCredit : t.title.quickAddDebit)}
      cancelLabel={t.buttons.cancel}
      submitLabel={t.buttons.add}
      submitting={addLedger.isPending}
      errorMessage={notice}
      onErrorDismiss={() => setNotice('')}
      onDismiss={onClose}
      // WEB-QUIRK: the main Add button stays active while the group form is open.
      onSubmit={() => void submit()}
    >
      {groupFormOpen ? (
        <AddQuickLedgerGroup onClose={() => setGroupFormOpen(false)} onNotice={setNotice} />
      ) : (
        <>
          <TextField control={control} name="name" label={t.labels.ledgerName} />

          <Controller
            control={control}
            name="ledger_group_id"
            render={({ field: { value }, fieldState: { error } }) => (
              <View style={styles.row}>
                <View style={styles.flex}>
                  <SelectInput
                    label={t.labels.ledgerGroup}
                    options={groupOptions}
                    value={value}
                    error={error?.message}
                    onChange={(option) =>
                      setValue('ledger_group_id', option.value, {
                        shouldValidate: true,
                        shouldDirty: true,
                      })
                    }
                  />
                </View>
                <IconButton
                  icon="plus"
                  mode="outlined"
                  style={styles.sideButton}
                  accessibilityLabel={tips.quickAddGroup}
                  onPress={() => setGroupFormOpen(true)}
                />
              </View>
            )}
          />

          <TextField control={control} name="alias" label={t.labels.alias} />
          <TextField control={control} name="code" label={t.labels.code} />

          <Controller
            control={control}
            name="cost_center_id"
            render={({ field: { value }, fieldState: { error } }) => (
              <View style={styles.row}>
                <View style={styles.flex}>
                  <SelectInput
                    label={t.labels.costCenters}
                    options={costCenterChoices}
                    value={value}
                    error={error?.message}
                    onChange={(option) =>
                      setValue('cost_center_id', option.value, { shouldDirty: true })
                    }
                  />
                </View>
                {value ? (
                  <IconButton
                    icon="close"
                    style={styles.sideButton}
                    accessibilityLabel={extra.clear}
                    onPress={() => setValue('cost_center_id', '', { shouldDirty: true })}
                  />
                ) : null}
              </View>
            )}
          />

          <AmountField control={control} name="opening_balance" label={t.labels.openingBalance} />
        </>
      )}

      <TextField
        control={control}
        name="description"
        label={t.labels.description}
        multiline
        numberOfLines={2}
      />
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  flex: { flex: 1 },
  // Lines the side button up with the input (the field label sits above it).
  sideButton: { marginTop: 25 },
});
