import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import React, { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { HelperText, IconButton, RadioButton, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import {
  ledgersApi,
  type CreatedLedger,
  type LedgerListRow,
  type LedgerSavePayload,
  type OpeningBalanceJournal,
} from '../../../../api/modules/accounts/ledgers/services';
import { useAuth } from '../../../../auth/AuthProvider';
import FormDialog from '../../../../components/common/FormDialog';
import AmountField from '../../../../components/form/AmountField';
import { costCenterOptions } from '../../../../components/form/costCenterOptions';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import TextField from '../../../../components/form/TextField';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { useCurrenciesQuery } from '../../../masters/currencies/currencyQueries';
import { useLedgerGroupOptions } from '../../ledgerGroups/useLedgerGroupOptions';
import { invalidateLedgerQueries, openingBalanceJournalKey } from '../ledgerQueries';
import AddQuickLedgerGroup from './AddQuickLedgerGroup';

const t = dictionary.accounts.forms.ledgers.form;
const v = t.errors.validation;
const extra = dictionary.accountsExtra.ledgers;
const tips = dictionary.tooltips;

// Natures whose top-level group may take ledgers directly (web keeps [3, 4] in the list).
const TOP_LEVEL_NATURES = [3, 4];

type Side = 'credit' | 'debit';

type FormValues = {
  name: string;
  ledger_group_id: string;
  alias: string;
  code: string;
  currency_id: string;
  description: string;
  opening_balance: string;
  opening_balance_side: Side | '';
  cost_center_id: string;
};

// Server validation errors mobile can show under a field (web shows name, alias, code and
// currency_id).
const FIELDS: (keyof FormValues)[] = [
  'name',
  'ledger_group_id',
  'alias',
  'code',
  'currency_id',
  'description',
  'opening_balance',
  'opening_balance_side',
  'cost_center_id',
];

// WEB-QUIRK: web makes the side and the "as at" date required when the opening balance is above
// zero, but its yup `when` callback reads the value as a number while yup v1 passes an array,
// so neither is ever required. Mobile leaves them optional the same way.
const schema = yup.object({
  name: yup.string().required(v.nameRequired),
  ledger_group_id: yup.string().required(v.groupRequired),
});

// Web sanitizedNumber: commas dropped, anything unreadable becomes 0.
const sanitizedNumber = (value: string) => parseFloat(value.replace(/,/g, '')) || 0;

export type LedgerFormProps = {
  // The Ledgers list row being edited; omitted to create.
  ledger?: LedgerListRow;
  // Web toggleOpen(false).
  onClose: () => void;
  // Web isQuickAdd + setNewLedger: the caller selects the created ledger.
  isQuickAdd?: boolean;
  onAdded?: (ledger: CreatedLedger) => void;
  // Web success snackbar; the caller shows it because this dialog closes.
  onNotice?: (message: string) => void;
};

type FieldsProps = LedgerFormProps & { journal: OpeningBalanceJournal | null };

// The form itself, mounted once the opening balance journal (edit only) has loaded so its
// default values can include it.
function LedgerFormFields({
  ledger,
  onClose,
  isQuickAdd = false,
  onAdded,
  onNotice,
  journal,
}: FieldsProps) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState('');
  const [groupFormOpen, setGroupFormOpen] = useState(false);
  const { options: ledgerGroups } = useLedgerGroupOptions();

  // ===== Options =====
  // Web: editing keeps the groups of the ledger's nature; creating offers every group except the
  // top-level nature groups (apart from natures 3 and 4).
  const editedNatureId = ledger?.ledger_group ? ledger.ledger_group.nature_id : null;
  const groupOptions = useMemo(
    () =>
      ledgerGroups
        .filter((group) =>
          editedNatureId !== null
            ? group.nature_id === editedNatureId
            : group.id !== group.nature_id || TOP_LEVEL_NATURES.includes(group.nature_id)
        )
        .map((group) => ({ value: String(group.id), label: group.name })),
    [ledgerGroups, editedNatureId]
  );

  // Web CurrencySelectProvider (['currencies']).
  const currenciesQuery = useCurrenciesQuery();
  const currencyOptions: SelectOption[] = useMemo(
    () =>
      (currenciesQuery.data ?? []).map((currency) => ({
        value: String(currency.id),
        label: `${currency.name_plural} (${currency.symbol})`,
      })),
    [currenciesQuery.data]
  );

  // The journal's cost center is offered even when it is not one of the user's.
  const journalCostCenter = journal?.cost_centers?.[0];
  const costCenterChoices = useMemo(() => {
    const userCostCenters = authOrganization?.costCenters ?? [];
    const missing =
      journalCostCenter &&
      !userCostCenters.some(
        (costCenter: { id: number | string }) =>
          String(costCenter.id) === String(journalCostCenter.id)
      );
    return costCenterOptions(missing ? [...userCostCenters, journalCostCenter] : userCostCenters);
  }, [authOrganization?.costCenters, journalCostCenter]);

  // ===== Form =====
  const defaultOpeningBalance =
    journal?.amount !== undefined && journal?.amount !== null ? String(journal.amount) : '';
  const defaultCostCenterId = journalCostCenter ? String(journalCostCenter.id) : '';
  const defaultCurrencyId = ledger?.currency_id ?? ledger?.currency?.id ?? null;

  const { control, handleSubmit, setValue, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      name: ledger?.name ?? '',
      ledger_group_id: ledger?.ledger_group?.id ? String(ledger.ledger_group.id) : '',
      alias: ledger?.alias ?? '',
      code: ledger?.code ?? '',
      currency_id: defaultCurrencyId ? String(defaultCurrencyId) : '',
      description: ledger?.description ?? '',
      opening_balance: defaultOpeningBalance,
      opening_balance_side: journal
        ? journal.credit_ledger_id === ledger?.id
          ? 'credit'
          : 'debit'
        : '',
      cost_center_id: defaultCostCenterId,
    },
  });

  // WEB-QUIRK: the "As at" picker shows the recording start date and ignores changes, so the
  // balance is always dated on the organization's recording start date.
  const asAt = organization?.recording_start_date;

  const toPayload = (values: FormValues): LedgerSavePayload => {
    const payload: LedgerSavePayload = {
      name: values.name,
      alias: values.alias,
      code: values.code,
      description: values.description,
      ledger_group_id: values.ledger_group_id ? Number(values.ledger_group_id) : null,
      as_at: asAt,
      currency_id: values.currency_id ? Number(values.currency_id) : null,
    };
    // Web leaves the balance out until it is typed in; a cleared field sends 0.
    if (values.opening_balance !== '' || defaultOpeningBalance !== '') {
      payload.opening_balance = sanitizedNumber(values.opening_balance);
    }
    if (values.opening_balance_side) payload.opening_balance_side = values.opening_balance_side;
    // Web sends the picked cost center, or null once a picked one is cleared.
    if (values.cost_center_id) payload.cost_center_id = Number(values.cost_center_id);
    else if (defaultCostCenterId) payload.cost_center_id = null;
    return payload;
  };

  // ===== Save =====
  const onError = (error: unknown) => {
    // Web shows the 400 validation errors under the fields and every other error as a snackbar.
    if (isAxiosError(error) && error.response?.status === 400) {
      const fieldErrors = getFieldErrors(error);
      const shown = FIELDS.filter((field) => fieldErrors[field]);
      shown.forEach((field) => setError(field, { type: 'server', message: fieldErrors[field] }));
      if (shown.length) return;
    }
    setNotice(getErrorMessage(error, t.messages.somethingWentWrong));
  };

  const addLedger = useMutation({
    mutationFn: (values: FormValues) => ledgersApi.add(toPayload(values)),
    onSuccess: (data) => {
      invalidateLedgerQueries(queryClient, organizationId);
      if (isQuickAdd && data?.ledger) onAdded?.(data.ledger);
      onNotice?.(t.messages.createSuccess);
      onClose();
    },
    onError,
  });

  const updateLedger = useMutation({
    mutationFn: (values: FormValues) =>
      ledgersApi.update({ ...toPayload(values), id: ledger?.id as number }),
    onSuccess: () => {
      // Web refreshes only the list; mobile also refreshes the ledger pickers and groups.
      invalidateLedgerQueries(queryClient, organizationId);
      onNotice?.(t.messages.updateSuccess);
      onClose();
    },
    onError,
  });

  const saving = addLedger.isPending || updateLedger.isPending;
  const submit = handleSubmit((values) =>
    ledger?.id ? updateLedger.mutate(values) : addLedger.mutate(values)
  );

  const groupLocked = !!ledger?.ledger_group_id;
  const currencyLocked = ledger?.has_transactions ?? false;

  return (
    <FormDialog
      title={ledger ? format(t.title.edit, { name: ledger.name }) : t.title.create}
      cancelLabel={t.buttons.cancel}
      submitLabel={t.buttons.submit}
      submitting={saving}
      errorMessage={notice}
      onErrorDismiss={() => setNotice('')}
      onDismiss={onClose}
      // WEB-QUIRK: Submit stays active while the quick add group form is open.
      onSubmit={() => void submit()}
    >
      <TextField control={control} name="name" label={t.labels.ledgerName} />

      {groupFormOpen ? (
        <AddQuickLedgerGroup onClose={() => setGroupFormOpen(false)} onNotice={setNotice} />
      ) : (
        <>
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
                    disabled={groupLocked}
                    onChange={(option) =>
                      setValue('ledger_group_id', option.value, {
                        shouldValidate: true,
                        shouldDirty: true,
                      })
                    }
                  />
                </View>
                {groupLocked ? null : (
                  <IconButton
                    icon="plus"
                    mode="outlined"
                    style={styles.sideButton}
                    accessibilityLabel={tips.quickAddGroup}
                    onPress={() => setGroupFormOpen(true)}
                  />
                )}
              </View>
            )}
          />

          <TextField control={control} name="alias" label={t.labels.alias} />
          <TextField control={control} name="code" label={t.labels.code} />

          <Controller
            control={control}
            name="currency_id"
            render={({ field: { value }, fieldState: { error } }) => (
              <View>
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <SelectInput
                      label={t.labels.currency}
                      options={currencyOptions}
                      value={value}
                      error={error?.message}
                      disabled={currencyLocked}
                      onChange={(option) =>
                        setValue('currency_id', option.value, {
                          shouldValidate: true,
                          shouldDirty: true,
                        })
                      }
                    />
                  </View>
                  {value && !currencyLocked ? (
                    <IconButton
                      icon="close"
                      style={styles.sideButton}
                      accessibilityLabel={extra.clear}
                      onPress={() =>
                        setValue('currency_id', '', { shouldValidate: true, shouldDirty: true })
                      }
                    />
                  ) : null}
                </View>
                {currencyLocked ? (
                  <Text style={[styles.caption, { color: palette.textSecondary }]}>
                    {extra.form.currencyLocked}
                  </Text>
                ) : null}
              </View>
            )}
          />

          <TextField
            control={control}
            name="description"
            label={t.labels.description}
            multiline
            numberOfLines={2}
          />
        </>
      )}

      <Text style={[styles.section, { color: palette.textPrimary }]}>
        {t.sections.openingBalanceDetails}
      </Text>

      <AmountField control={control} name="opening_balance" label={t.labels.openingBalance} />

      <Controller
        control={control}
        name="opening_balance_side"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <View>
            <RadioButton.Group value={value} onValueChange={(side) => onChange(side as Side)}>
              <View style={styles.radios}>
                <RadioButton.Item
                  value="credit"
                  label={t.labels.credit}
                  position="leading"
                  style={styles.radio}
                  labelStyle={styles.radioLabel}
                />
                <RadioButton.Item
                  value="debit"
                  label={t.labels.debit}
                  position="leading"
                  style={styles.radio}
                  labelStyle={styles.radioLabel}
                />
              </View>
            </RadioButton.Group>
            {error?.message ? <HelperText type="error">{error.message}</HelperText> : null}
          </View>
        )}
      />

      <View>
        <Text style={[styles.label, { color: palette.textSecondary }]}>{t.labels.asAt}</Text>
        <TextInput
          mode="outlined"
          editable={false}
          value={asAt ? readableDate(asAt) : ''}
          accessibilityLabel={t.labels.asAt}
          outlineStyle={styles.outline}
          outlineColor={palette.divider}
          textColor={palette.textPrimary}
          style={{ backgroundColor: palette.paper }}
          left={<TextInput.Icon icon="calendar-clock" color={palette.textSecondary} size={20} />}
        />
      </View>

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
    </FormDialog>
  );
}

// Port of live-repo accounts/ledgers/forms/LedgerForm.tsx (with its LedgerGroupProvider and
// CurrencySelectProvider), as a full-screen form: create, edit (after loading the ledger's
// opening balance journal, like web's skeleton) and quick add from the user ledger link form.
export default function LedgerForm(props: LedgerFormProps) {
  const { ledger, onClose } = props;
  const { authOrganization } = useAuth();
  const ledgerId = ledger?.id;

  // Web GET opening_balance_journal on every edit; a failure leaves the balance fields empty.
  const journalQuery = useQuery({
    queryKey: openingBalanceJournalKey(authOrganization?.organization.id, ledgerId ?? 0),
    queryFn: () => ledgersApi.openingBalanceJournal(ledgerId as number),
    enabled: !!ledgerId,
    refetchOnMount: 'always',
    retry: false,
  });

  if (ledgerId && !journalQuery.isFetchedAfterMount) {
    return (
      <FormDialog
        title={format(t.title.edit, { name: ledger?.name ?? '' })}
        cancelLabel={t.buttons.cancel}
        submitLabel={t.buttons.submit}
        loading
        onDismiss={onClose}
        onSubmit={() => undefined}
      >
        {null}
      </FormDialog>
    );
  }

  return <LedgerFormFields {...props} journal={ledgerId ? (journalQuery.data ?? null) : null} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  flex: { flex: 1 },
  // Lines the side button up with the input (the field label sits above it).
  sideButton: { marginTop: 25 },
  caption: { fontSize: 12, marginTop: 4 },
  section: { fontFamily: fonts.semiBold, fontSize: 18, textAlign: 'center', marginTop: 8 },
  radios: { flexDirection: 'row', flexWrap: 'wrap' },
  radio: { paddingHorizontal: 0, paddingVertical: 4 },
  radioLabel: { textAlign: 'left', marginLeft: 4 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
});
