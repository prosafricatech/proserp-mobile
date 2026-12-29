import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import React, { useMemo, useState } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { IconButton, Tooltip } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import {
  bankReconciliationApi,
  type BankAccount,
  type BankAccountPayload,
  type EligibleLedger,
} from '../../../../api/modules/accounts/bankReconciliation/services';
import { banksApi } from '../../../../api/modules/masters/banks/services';
import type { Bank } from '../../../../api/modules/masters/types';
import { useAuth } from '../../../../auth/AuthProvider';
import FormDialog from '../../../../components/common/FormDialog';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import TextField from '../../../../components/form/TextField';
import { dictionary, format } from '../../../../i18n';
import { bankReconciliationKeys } from '../bankReconciliationQueries';
import QuickAddBank from './QuickAddBank';

const t = dictionary.accounts.forms.bankReconciliation.accountForm;
const extra = dictionary.accountsExtra.bankReconciliation.accountForm;

type FormValues = {
  id?: number;
  ledger_id: number | null;
  bank_id?: number | null;
  account_number?: string;
  iban?: string;
  swift_code?: string;
  // Typed text; the schema turns it into a number like web's valueAsNumber.
  auto_match_day_tolerance?: string | number;
};

const schema = yup.object({
  ledger_id: yup.mixed().required(t.errors.validation.ledgerRequired),
  bank_id: yup.number().nullable(),
  account_number: yup.string().nullable(),
  iban: yup.string().nullable(),
  swift_code: yup.string().nullable(),
  // Web shows yup's default (English) messages here.
  auto_match_day_tolerance: yup
    .number()
    .typeError(extra.toleranceNumber)
    .min(0, extra.toleranceMin)
    .max(60, extra.toleranceMax)
    .nullable(),
});

const FIELDS: (keyof FormValues)[] = [
  'ledger_id',
  'bank_id',
  'account_number',
  'iban',
  'swift_code',
  'auto_match_day_tolerance',
];

// Web getOptionLabel of the two pickers.
const ledgerOption = (ledger: EligibleLedger): SelectOption => ({
  value: String(ledger.id),
  label: ledger.code ? `${ledger.code} - ${ledger.name}` : ledger.name,
});
const bankOption = (bank: Bank): SelectOption => ({
  value: String(bank.id),
  label: bank.short_name ? `${bank.name} (${bank.short_name})` : bank.name,
});

const NO_LEDGERS: EligibleLedger[] = [];
const NO_BANKS: Bank[] = [];

type Props = {
  bankAccount?: BankAccount;
  onClose: () => void;
  // The success message (web snackbar), shown by the list once this dialog has closed.
  onSaved: (message: string) => void;
};

// Port of live-repo accounts/bankReconciliation/forms/BankAccountForm.tsx: links a cash/bank
// ledger to its bank, account details and auto-match tolerance.
export default function BankAccountForm({ bankAccount, onClose, onSaved }: Props) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState('');
  const [openQuickAddBank, setOpenQuickAddBank] = useState(false);
  // A bank just created with Quick Add, offered until the banks list has reloaded.
  const [addedBank, setAddedBank] = useState<Bank | null>(null);
  const isEditing = !!bankAccount?.id;

  // ===== Options =====
  const eligibleLedgersQuery = useQuery({
    queryKey: bankReconciliationKeys.eligibleLedgers(organizationId),
    queryFn: () => bankReconciliationApi.eligibleLedgers(),
    staleTime: 60 * 1000,
  });
  const eligibleLedgers = eligibleLedgersQuery.data ?? NO_LEDGERS;

  const banksQuery = useQuery({
    queryKey: bankReconciliationKeys.banks(organizationId),
    queryFn: () => banksApi.list({ page: 1, limit: 200 }),
    staleTime: 5 * 60 * 1000,
  });
  const banks = banksQuery.data?.data ?? NO_BANKS;

  // Editing offers the account's own ledger too (it is no longer "eligible").
  const ownLedger = bankAccount?.ledger;
  const ledgerOptions = useMemo(
    () => (ownLedger ? [ownLedger, ...eligibleLedgers] : eligibleLedgers).map(ledgerOption),
    [ownLedger, eligibleLedgers]
  );
  const bankOptions = useMemo(
    () =>
      (addedBank && !banks.some((bank) => String(bank.id) === String(addedBank.id))
        ? [...banks, addedBank]
        : banks
      ).map(bankOption),
    [banks, addedBank]
  );

  // ===== Form =====
  const { control, handleSubmit, setValue, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      id: bankAccount?.id,
      ledger_id: bankAccount?.ledger_id ?? bankAccount?.ledger?.id ?? null,
      bank_id: bankAccount?.bank_id ?? bankAccount?.bank?.id ?? null,
      account_number: bankAccount?.account_number ?? '',
      iban: bankAccount?.iban ?? '',
      swift_code: bankAccount?.swift_code ?? '',
      auto_match_day_tolerance: String(bankAccount?.auto_match_day_tolerance ?? 0),
    },
  });

  // ===== Save (add / update) =====
  const saveMutation = useMutation({
    mutationFn: (values: BankAccountPayload) =>
      isEditing
        ? bankReconciliationApi.updateBankAccount({ ...values, id: bankAccount!.id })
        : bankReconciliationApi.addBankAccount(values),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: bankReconciliationKeys.bankAccounts(organizationId),
      });
      if (!isEditing) {
        void queryClient.invalidateQueries({
          queryKey: bankReconciliationKeys.eligibleLedgers(organizationId),
        });
      }
      onSaved(isEditing ? t.messages.updateSuccess : t.messages.createSuccess);
      onClose();
    },
    onError: (error) => {
      // Web shows the backend's validation_errors under the fields on a 400, and a snackbar
      // otherwise.
      const fieldErrors = getFieldErrors(error);
      const fields = Object.entries(fieldErrors).filter(([field]) =>
        FIELDS.includes(field as keyof FormValues)
      );
      if (isAxiosError(error) && error.response?.status === 400 && fields.length) {
        fields.forEach(([field, message]) =>
          setError(field as keyof FormValues, { type: 'server', message })
        );
        return;
      }
      setNotice(getErrorMessage(error));
    },
  });

  const submit = handleSubmit((values) =>
    saveMutation.mutate({
      ...values,
      ledger_id: values.ledger_id === null ? null : Number(values.ledger_id),
      auto_match_day_tolerance:
        values.auto_match_day_tolerance === undefined || values.auto_match_day_tolerance === ''
          ? undefined
          : Number(values.auto_match_day_tolerance),
    } as BankAccountPayload)
  );

  const title = bankAccount
    ? format(t.title.edit, { name: bankAccount.ledger?.name ?? t.title.defaultName })
    : t.title.create;

  return (
    <FormDialog
      title={title}
      cancelLabel={t.buttons.cancel}
      submitLabel={t.buttons.submit}
      submitting={saveMutation.isPending}
      errorMessage={notice}
      onErrorDismiss={() => setNotice('')}
      onDismiss={onClose}
      onSubmit={() => void submit()}
    >
      <Controller
        control={control}
        name="ledger_id"
        render={({ field: { value }, fieldState: { error } }) => (
          <SelectInput
            label={t.labels.ledger}
            options={ledgerOptions}
            value={value === null || value === undefined ? '' : String(value)}
            error={error?.message}
            disabled={isEditing}
            onChange={(option) =>
              setValue('ledger_id', Number(option.value), {
                shouldValidate: true,
                shouldDirty: true,
              })
            }
          />
        )}
      />

      {!openQuickAddBank ? (
        <Controller
          control={control}
          name="bank_id"
          render={({ field: { value }, fieldState: { error } }) => (
            <View style={styles.bankRow}>
              <View style={styles.flex}>
                <SelectInput
                  label={t.labels.bank}
                  options={bankOptions}
                  value={value === null || value === undefined ? '' : String(value)}
                  error={error?.message}
                  onChange={(option) =>
                    setValue('bank_id', Number(option.value), {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                />
              </View>
              {/* Web: the Autocomplete's add adornment and its clear icon. */}
              <View style={styles.bankActions}>
                <Tooltip title={dictionary.tooltips.quickAddBank}>
                  <IconButton
                    icon="plus"
                    mode="outlined"
                    accessibilityLabel={dictionary.tooltips.quickAddBank}
                    onPress={() => setOpenQuickAddBank(true)}
                  />
                </Tooltip>
                {value !== null && value !== undefined ? (
                  <IconButton
                    icon="close"
                    accessibilityLabel={extra.clearBank}
                    onPress={() =>
                      setValue('bank_id', null, { shouldValidate: true, shouldDirty: true })
                    }
                  />
                ) : null}
              </View>
            </View>
          )}
        />
      ) : (
        <QuickAddBank
          onCancel={() => setOpenQuickAddBank(false)}
          onNotice={setNotice}
          onCreated={(bank) => {
            setAddedBank(bank);
            setValue('bank_id', Number(bank.id), { shouldDirty: true, shouldValidate: true });
            setOpenQuickAddBank(false);
          }}
        />
      )}

      <TextField control={control} name="account_number" label={t.labels.accountNumber} />
      <TextField control={control} name="iban" label={t.labels.iban} autoCapitalize="characters" />
      <TextField
        control={control}
        name="swift_code"
        label={t.labels.swiftCode}
        autoCapitalize="characters"
      />
      <TextField
        control={control}
        name="auto_match_day_tolerance"
        label={t.labels.autoMatchTolerance}
        keyboardType="number-pad"
        helper={t.helperText.autoMatchTolerance}
      />
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  bankRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  flex: { flex: 1 },
  bankActions: { flexDirection: 'row', marginTop: 24 },
});
