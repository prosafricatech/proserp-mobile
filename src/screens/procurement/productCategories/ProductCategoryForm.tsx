import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import type { CreatedLedger } from '../../../api/modules/accounts/ledgers/services';
import { productCategoriesApi } from '../../../api/modules/procurement/productCategories/services';
import type {
  ProductCategory,
  ProductCategoryPayload,
} from '../../../api/modules/procurement/productCategories/types';
import FormDialog from '../../../components/common/FormDialog';
import { SelectInput, type SelectOption } from '../../../components/form/SelectField';
import TextField from '../../../components/form/TextField';
import { dictionary, format } from '../../../i18n';
import QuickAddLedger, {
  withAddedLedger,
  type QuickAddLedgerType,
} from '../../accounts/ledgers/forms/QuickAddLedger';
import { useLedgerOptions } from '../../accounts/ledgers/forms/useLedgerOptions';
import { useOrganizationId } from '../products/productsShared';
import { productCategoryKeys, useProductCategoryOptions } from './productCategoriesShared';

const t = dictionary.procurement.productCategories.form;
const v = t.errors.validation;
const extra = dictionary.procurementExtra.products;

// Web LedgerSelect allowedGroups of the two ledger fields.
const INCOME_LEDGER_GROUPS = ['Sales and Revenue'];
const EXPENSE_LEDGER_GROUPS = ['Direct Expenses', 'Indirect Expenses'];

// Select values are strings; web starts both ledgers at 0, so an empty pick fails .positive().
const ledgerId = (value: unknown, original: unknown) =>
  original === '' || original === null || original === undefined ? 0 : value;

const schema = yup.object({
  name: yup.string().required(v.name.required),
  parent_id: yup.string().default(''),
  income_ledger_id: yup
    .number()
    .transform(ledgerId)
    .required(v.income_ledger_id.required)
    .positive(v.income_ledger_id.positive),
  expense_ledger_id: yup
    .number()
    .transform(ledgerId)
    .required(v.expense_ledger_id.required)
    .positive(v.expense_ledger_id.positive),
  description: yup.string().default(''),
});

type FormValues = {
  name: string;
  parent_id: string;
  income_ledger_id: string;
  expense_ledger_id: string;
  description: string;
};

type Props = {
  productCategory?: ProductCategory | null;
  onClose: () => void;
  onNotice: (message: string) => void;
};

type LedgerField = 'income_ledger_id' | 'expense_ledger_id';

const idText = (value?: number | null) => (value ? String(value) : '');

// Port of live-repo productCategories/ProductCategoryFormDialogContent.tsx.
export default function ProductCategoryForm({ productCategory = null, onClose, onNotice }: Props) {
  const organizationId = useOrganizationId();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  // Web: credit opens the quick add for the income ledger, debit for the expense ledger.
  const [quickAddLedgerType, setQuickAddLedgerType] = useState<QuickAddLedgerType | null>(null);
  const [addedLedgers, setAddedLedgers] = useState<Partial<Record<LedgerField, CreatedLedger>>>({});
  const isEditing = !!productCategory?.id;

  // ---- Options ----
  const categoryOptionsQuery = useProductCategoryOptions();
  const parentOptions = useMemo(
    () =>
      (categoryOptionsQuery.data ?? []).map((category) => ({
        value: String(category.id),
        label: category.name,
      })),
    [categoryOptionsQuery.data]
  );
  const incomeLedgerOptions = useLedgerOptions(INCOME_LEDGER_GROUPS, true);
  const expenseLedgerOptions = useLedgerOptions(EXPENSE_LEDGER_GROUPS, true);

  const { control, handleSubmit, setValue, setError, clearErrors } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      name: productCategory?.name ?? '',
      parent_id: idText(productCategory?.parent_id),
      income_ledger_id: idText(productCategory?.income_ledger_id),
      expense_ledger_id: idText(productCategory?.expense_ledger_id),
      description: productCategory?.description ?? '',
    },
  });

  // ---- Save (add / update) ----
  const mutation = useMutation({
    mutationFn: (payload: ProductCategoryPayload) =>
      isEditing
        ? productCategoriesApi.update({ ...payload, id: productCategory!.id })
        : productCategoriesApi.create(payload),
    onSuccess: () => {
      onClose();
      onNotice(isEditing ? t.messages.updateSuccess : t.messages.createSuccess);
      void queryClient.invalidateQueries({ queryKey: productCategoryKeys.all(organizationId) });
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) => {
        if (field in schema.fields) setError(field as keyof FormValues, { message });
      });
      setErrorMessage(getErrorMessage(error));
    },
  });

  const submit = handleSubmit((values) =>
    mutation.mutate({
      name: values.name,
      parent_id: values.parent_id ? Number(values.parent_id) : null,
      income_ledger_id: Number(values.income_ledger_id),
      expense_ledger_id: Number(values.expense_ledger_id),
      description: values.description,
    })
  );

  // WEB-QUIRK: unlike the HR forms, web shows the quick add ledger button here without
  // checking the AccountsMasters:Create permission.
  const renderLedger = (
    name: LedgerField,
    label: string,
    options: SelectOption[],
    ledgerType: QuickAddLedgerType
  ) => (
    <Controller
      control={control}
      name={name}
      render={({ field: { value }, fieldState: { error } }) => (
        <View style={styles.row}>
          <View style={styles.flex}>
            <SelectInput
              label={label}
              options={withAddedLedger(options, addedLedgers[name] ?? null)}
              value={value}
              error={error?.message}
              onChange={(option) =>
                setValue(name, option.value, { shouldValidate: true, shouldDirty: true })
              }
            />
          </View>
          <IconButton
            icon="plus"
            mode="outlined"
            style={styles.sideButton}
            accessibilityLabel={dictionary.tooltips.quickAddLedger}
            onPress={() => setQuickAddLedgerType(ledgerType)}
          />
        </View>
      )}
    />
  );

  return (
    <>
      <FormDialog
        title={isEditing ? format(t.pageTitle, { categoryName: productCategory!.name }) : t.title}
        cancelLabel={t.buttons.cancel}
        submitLabel={t.buttons.save}
        submitting={mutation.isPending}
        errorMessage={errorMessage}
        onErrorDismiss={() => setErrorMessage('')}
        onDismiss={onClose}
        onSubmit={() => void submit()}
      >
        <TextField control={control} name="name" label={t.labels.categoryName} />

        <Controller
          control={control}
          name="parent_id"
          render={({ field: { value }, fieldState: { error } }) => (
            <View style={styles.row}>
              <View style={styles.flex}>
                <SelectInput
                  label={t.labels.parentCategory}
                  options={parentOptions}
                  value={value}
                  error={error?.message}
                  onChange={(option) => {
                    // Web: a category cannot be its own parent.
                    if (productCategory && String(productCategory.id) === option.value) {
                      setValue('parent_id', '');
                      setError('parent_id', {
                        message:
                          dictionary.procurement.forms.productCategories.form.errors
                            .cannotBeOwnParent,
                      });
                      return;
                    }
                    clearErrors('parent_id');
                    setValue('parent_id', option.value, { shouldDirty: true });
                  }}
                />
              </View>
              {value ? (
                <IconButton
                  icon="close"
                  style={styles.sideButton}
                  accessibilityLabel={extra.actions.clear}
                  onPress={() => setValue('parent_id', '', { shouldDirty: true })}
                />
              ) : null}
            </View>
          )}
        />

        {renderLedger('income_ledger_id', t.labels.incomeLedger, incomeLedgerOptions, 'credit')}
        {renderLedger('expense_ledger_id', t.labels.expenseLedger, expenseLedgerOptions, 'debit')}
        <TextField
          control={control}
          name="description"
          label={t.labels.description}
          multiline
          numberOfLines={2}
        />
      </FormDialog>

      {quickAddLedgerType ? (
        <QuickAddLedger
          ledgerType={quickAddLedgerType}
          heading={dictionary.tooltips.quickAddLedger}
          onClose={() => setQuickAddLedgerType(null)}
          onNotice={setErrorMessage}
          onAdded={(ledger) => {
            const field: LedgerField =
              quickAddLedgerType === 'credit' ? 'income_ledger_id' : 'expense_ledger_id';
            setAddedLedgers((current) => ({ ...current, [field]: ledger }));
            setValue(field, String(ledger.id), { shouldValidate: true, shouldDirty: true });
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1 },
  // Lines the side buttons up with the input (the field label sits above it).
  sideButton: { marginTop: 25 },
});
