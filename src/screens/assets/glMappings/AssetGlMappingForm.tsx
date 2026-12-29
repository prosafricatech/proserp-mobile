// Port of live-repo assets/glMappings/AssetGlMappingFormDialogContent.tsx: create or edit an asset
// category's GL mapping. The category (fixed once the mapping exists), its four ledgers
// (LedgerSelect with web's groups) and the optional defaults a new asset of the category starts
// with (the depreciation method, the useful life and the rate), in web's order. Web's schema has
// no `.when`: only the category and the four ledgers are required, and the defaults are never
// checked against the method.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { StyleSheet } from 'react-native';
import { ProgressBar, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import {
  assetGlMappingsApi,
  type AssetGlMapping,
  type AssetGlMappingPayload,
} from '../../../api/modules/assets/glMappings/services';
import { DEPRECIATION_METHODS } from '../../../api/modules/assets/types';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import InlineAlert from '../../../components/common/InlineAlert';
import LedgerSelect from '../../../components/form/LedgerSelect';
import SelectField, { SelectInput, type SelectOption } from '../../../components/form/SelectField';
import TextField from '../../../components/form/TextField';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { isUnavailableOffline } from '../../bioProduction/shared/bioReferenceQueries';
import { useProductCategoryOptions } from '../../procurement/productCategories/productCategoriesShared';
import { assetKeys } from '../assetQueries';

const t = dictionary.assets.glMappings;
const v = t.form.errors.validation;
const methodLabels = dictionary.assets.common.depreciationMethods;

// ---------- Validation (web validationSchema) ----------

// Web: an empty number input holds '' and saves as null.
const emptyToNull = (value: unknown, originalValue: unknown) =>
  typeof originalValue === 'string' && originalValue.trim() === '' ? null : value;

const schema = yup.object({
  product_category_id: yup.number().required(v.productCategoryId.required).positive(),
  asset_ledger_id: yup.number().required(v.assetLedgerId.required).positive(),
  accumulated_depreciation_ledger_id: yup
    .number()
    .required(v.accumulatedDepreciationLedgerId.required)
    .positive(),
  depreciation_expense_ledger_id: yup
    .number()
    .required(v.depreciationExpenseLedgerId.required)
    .positive(),
  disposal_gain_loss_ledger_id: yup
    .number()
    .required(v.disposalGainLossLedgerId.required)
    .positive(),
  // Deviation: a phone's text field can hold text that is not a number (web's number inputs
  // cannot), so the two defaults say so in the user's language instead of yup's English text.
  default_useful_life_months: yup
    .number()
    .typeError(t.mobile.enterNumber)
    .nullable()
    .transform(emptyToNull),
  default_depreciation_method: yup.string().nullable(),
  default_depreciation_rate: yup
    .number()
    .typeError(t.mobile.enterNumber)
    .nullable()
    .transform(emptyToNull),
});

type FormValues = {
  product_category_id: number | null;
  asset_ledger_id: number | null;
  accumulated_depreciation_ledger_id: number | null;
  depreciation_expense_ledger_id: number | null;
  disposal_gain_loss_ledger_id: number | null;
  /** The typed text; the schema turns it into a number, or null when empty. */
  default_useful_life_months: string;
  /** '' is web's "—" (no default method). */
  default_depreciation_method: string;
  /** The typed text; the schema turns it into a number, or null when empty. */
  default_depreciation_rate: string;
};

const resolver = yupResolver(schema) as unknown as Resolver<FormValues>;

// yupResolver hands the submit the schema's output (numbers, and null for the empty defaults),
// which is what web sends.
const payloadOf = (values: FormValues) => values as unknown as AssetGlMappingPayload;

// Server validation errors shown on their field (the snackbar shows the server's message too).
const FORM_FIELDS = new Set<string>([
  'product_category_id',
  'asset_ledger_id',
  'accumulated_depreciation_ledger_id',
  'depreciation_expense_ledger_id',
  'disposal_gain_loss_ledger_id',
  'default_useful_life_months',
  'default_depreciation_method',
  'default_depreciation_rate',
]);

// ---------- Fields ----------

type LedgerField = {
  name:
    | 'asset_ledger_id'
    | 'accumulated_depreciation_ledger_id'
    | 'depreciation_expense_ledger_id'
    | 'disposal_gain_loss_ledger_id';
  /** The mapping's ledger record (what web's LedgerSelect gets as its defaultValue). */
  stored:
    | 'asset_ledger'
    | 'accumulated_depreciation_ledger'
    | 'depreciation_expense_ledger'
    | 'disposal_gain_loss_ledger';
  label: string;
  /** Web's LedgerSelect allowedGroups; none offers every ledger. */
  allowedGroups?: string[];
};

// The four ledgers in web's order.
const LEDGER_FIELDS: LedgerField[] = [
  {
    name: 'asset_ledger_id',
    stored: 'asset_ledger',
    label: t.form.labels.assetLedger,
    allowedGroups: ['Fixed Assets'],
  },
  {
    name: 'accumulated_depreciation_ledger_id',
    stored: 'accumulated_depreciation_ledger',
    label: t.form.labels.accumulatedDepreciationLedger,
    allowedGroups: ['Fixed Assets'],
  },
  {
    name: 'depreciation_expense_ledger_id',
    stored: 'depreciation_expense_ledger',
    label: t.form.labels.depreciationExpenseLedger,
    allowedGroups: ['Direct Expenses', 'Indirect Expenses'],
  },
  {
    name: 'disposal_gain_loss_ledger_id',
    stored: 'disposal_gain_loss_ledger',
    label: t.form.labels.disposalGainLossLedger,
  },
];

// Web's method select: "—" (no default) first, then the methods.
const METHOD_OPTIONS: SelectOption[] = [
  { value: '', label: t.mobile.noDefaultMethod },
  ...DEPRECIATION_METHODS.map((method) => ({ value: method, label: methodLabels[method] })),
];

const text = (value: number | string | null | undefined) =>
  value === null || value === undefined ? '' : String(value);

// Web defaultValues: the mapping being edited, or an empty form.
const defaultsOf = (mapping: AssetGlMapping | null): FormValues => ({
  product_category_id: mapping?.product_category_id ?? null,
  asset_ledger_id: mapping?.asset_ledger_id ?? null,
  accumulated_depreciation_ledger_id: mapping?.accumulated_depreciation_ledger_id ?? null,
  depreciation_expense_ledger_id: mapping?.depreciation_expense_ledger_id ?? null,
  disposal_gain_loss_ledger_id: mapping?.disposal_gain_loss_ledger_id ?? null,
  default_useful_life_months: text(mapping?.default_useful_life_months),
  default_depreciation_method: mapping?.default_depreciation_method ?? '',
  default_depreciation_rate: text(mapping?.default_depreciation_rate),
});

type Props = {
  /** The mapping to edit (web fills the form from its list row); none creates one. */
  mapping?: AssetGlMapping | null;
  onClose: () => void;
  /** Shows the success message (the form closes itself). */
  onSaved: (message: string) => void;
};

export default function AssetGlMappingForm({ mapping = null, onClose, onSaved }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const isEditing = mapping !== null;

  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver,
    defaultValues: defaultsOf(mapping),
  });

  // ---------- Categories (web: the page's ['productCategoryOptions'] query) ----------
  const categoriesQuery = useProductCategoryOptions();
  const categoryOptions = useMemo<SelectOption[]>(() => {
    const categories = categoriesQuery.data ?? [];
    const options = categories.map((category) => ({
      value: String(category.id),
      label: category.name,
    }));
    // Web opens the form only once its page has loaded the categories; here the form loads them,
    // so a mapping being edited shows its own category (a disabled field) in the meantime.
    const stored = mapping?.product_category;
    return stored && !categories.some((category) => category.id === mapping.product_category_id)
      ? [...options, { value: String(mapping.product_category_id), label: stored.name }]
      : options;
  }, [categoriesQuery.data, mapping]);

  // ---------- Save (web addMapping / updateMapping) ----------
  const save = useMutation({
    mutationFn: (payload: AssetGlMappingPayload) =>
      mapping
        ? assetGlMappingsApi.update({ ...payload, id: mapping.id })
        : assetGlMappingsApi.add(payload),
    onSuccess: () => {
      // Web ['assetGlMappings'].
      void queryClient.invalidateQueries({ queryKey: assetKeys.glMappings.list(organizationId) });
      // Web shows its own text here, not the server's message.
      onSaved(mapping ? t.form.messages.updateSuccess : t.form.messages.createSuccess);
      onClose();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) => {
        if (FORM_FIELDS.has(field)) setError(field as keyof FormValues, { message });
      });
      setErrorMessage(getErrorMessage(error, dictionary.masters.common.failed));
    },
  });

  return (
    <FormDialog
      title={isEditing ? t.form.editTitle : t.form.title}
      cancelLabel={t.form.buttons.cancel}
      submitLabel={t.form.buttons.save}
      submitting={save.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => void handleSubmit((values) => save.mutate(payloadOf(values)))()}
    >
      {isUnavailableOffline(categoriesQuery) ? (
        <InlineAlert severity="info">{dictionary.offline.notAvailableOffline}</InlineAlert>
      ) : null}

      {/* ---- Category: fixed once the mapping exists, as on web ---- */}
      <Controller
        control={control}
        name="product_category_id"
        render={({ field, fieldState }) => (
          <SelectInput
            label={t.form.labels.category}
            options={categoryOptions}
            value={field.value === null ? '' : String(field.value)}
            error={fieldState.error?.message}
            disabled={isEditing}
            onBlur={field.onBlur}
            onChange={(option) => field.onChange(Number(option.value))}
          />
        )}
      />
      {categoriesQuery.isLoading ? <ProgressBar indeterminate color={palette.primary} /> : null}

      {/* ---- Ledgers ---- */}
      {LEDGER_FIELDS.map((ledgerField) => (
        <Controller
          key={ledgerField.name}
          control={control}
          name={ledgerField.name}
          render={({ field, fieldState }) => (
            <LedgerSelect
              label={ledgerField.label}
              allowedGroups={ledgerField.allowedGroups}
              value={field.value}
              // Web LedgerSelect shows its defaultValue (the mapping's ledger) even when it falls
              // outside the groups; passing it as addedLedger keeps it visible the same way.
              addedLedger={mapping?.[ledgerField.stored] ?? null}
              error={fieldState.error?.message}
              onChange={(ledger) => field.onChange(ledger ? ledger.id : null)}
            />
          )}
        />
      ))}

      {/* ---- Defaults for new assets (web places the method above the section's title) ---- */}
      <SelectField
        control={control}
        name="default_depreciation_method"
        label={t.form.labels.defaultDepreciationMethod}
        options={METHOD_OPTIONS}
      />
      <Text style={[styles.section, { color: palette.textSecondary }]}>
        {t.form.sections.defaults}
      </Text>
      <TextField
        control={control}
        name="default_useful_life_months"
        label={t.form.labels.defaultUsefulLifeMonths}
        helper={t.form.help.defaultUsefulLifeMonths}
        keyboardType="number-pad"
      />
      <TextField
        control={control}
        name="default_depreciation_rate"
        label={t.form.labels.defaultDepreciationRate}
        helper={t.form.help.defaultDepreciationRate}
        keyboardType="decimal-pad"
      />
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  section: { fontFamily: fonts.semiBold, fontSize: 14, marginTop: 4, marginBottom: 8 },
});
