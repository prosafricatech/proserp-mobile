import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Checkbox, IconButton, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../api/client';
import type { MeasurementUnit } from '../../../api/modules/masters/types';
import { productsApi } from '../../../api/modules/procurement/products/services';
import type { Product, ProductPayload } from '../../../api/modules/procurement/products/types';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import AmountField from '../../../components/form/AmountField';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { SelectInput } from '../../../components/form/SelectField';
import TextField from '../../../components/form/TextField';
import { MODULES } from '../../../constants/modules';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useLedgerOptions } from '../../accounts/ledgers/forms/useLedgerOptions';
import MeasurementUnitForm from '../../masters/measurementUnits/MeasurementUnitForm';
import { useProductCategoryOptions } from '../productCategories/productCategoriesShared';
import ProductCategoryForm from '../productCategories/ProductCategoryForm';
import { useStoreOptions } from '../shared/useProcurementOptions';
import FreeSoloField from './FreeSoloField';
import {
  invalidateProducts,
  unitLabel,
  useAllMeasurementUnits,
  useOrganizationId,
  useProductParams,
} from './productsShared';

const f = dictionary.procurement.forms.products.form;
const v = f.errors.validation;
const tips = dictionary.tooltips;
const extra = dictionary.procurementExtra.products;

// Web LedgerSelect allowedGroups of the Stock Complement Ledger field.
const STOCK_COMPLEMENT_LEDGER_GROUPS = ['Capital', 'Expenses', 'Accounts Payable'];

type FormValues = {
  product_category_id: string;
  type: string;
  item_name: string;
  brand: string;
  model: string;
  sku: string;
  specifications: string;
  measurement_unit_id: string;
  vat_exempted: boolean;
  description: string;
  // Opening balance details (new Inventory products only).
  cost_center_id: string;
  stock_complement_ledger_id: string;
  opening_balance_date: string | null;
  store_id: string;
  opening_balance: string | null;
  unit_cost: string | null;
};

// Select values are strings; web stores 0 for an empty pick, so .min(1) reports "required".
const idOrZero = (value: unknown, original: unknown) =>
  original === '' || original === null || original === undefined ? 0 : value;
const numberOrNull = (_value: unknown, original: unknown) =>
  original === '' || original === null || original === undefined
    ? null
    : Number(String(original).replace(/,/g, ''));
const hasStore = (storeId: unknown) => Boolean(storeId);

// Same rules as web ProductFormDialogContent's validationObject.
function buildSchema(isEditing: boolean) {
  const base = {
    item_name: yup.string().required(v.itemName.required),
    product_category_id: yup
      .number()
      .transform(idOrZero)
      .min(1, v.productCategory.required)
      .required(v.productCategory.required),
    measurement_unit_id: yup
      .number()
      .transform(idOrZero)
      .min(1, v.measurementUnit.required)
      .required(v.measurementUnit.required),
    type: yup.string().required(v.type.required),
  };
  if (isEditing) return yup.object(base);

  // The opening balance fields are required only once a store is picked.
  return yup.object({
    ...base,
    store_id: yup.string().nullable(),
    cost_center_id: yup
      .number()
      .nullable()
      .transform(numberOrNull)
      .when('store_id', {
        is: hasStore,
        then: (schema) =>
          schema
            .typeError(v.costCenter.required)
            .required(v.costCenter.required)
            .min(1, v.costCenter.required),
      }),
    stock_complement_ledger_id: yup
      .number()
      .nullable()
      .transform(numberOrNull)
      .when('store_id', {
        is: hasStore,
        then: (schema) =>
          schema
            .typeError(v.stockComplementLedger.required)
            .required(v.stockComplementLedger.required)
            .min(1, v.stockComplementLedger.required),
      }),
    unit_cost: yup
      .number()
      .nullable()
      .transform(numberOrNull)
      .when('store_id', {
        is: hasStore,
        then: (schema) =>
          schema
            .typeError(v.unitCost.required)
            .required(v.unitCost.required)
            .positive(v.unitCost.positive),
      }),
    opening_balance_date: yup
      .string()
      .nullable()
      .when('store_id', {
        is: hasStore,
        then: (schema) =>
          schema.typeError(v.openingBalanceDate.required).required(v.openingBalanceDate.required),
      }),
  });
}

// Backend field names that differ from the form's (web handleServerErrors).
const SERVER_FIELD: Record<string, keyof FormValues> = {
  measurement_unit: 'measurement_unit_id',
  product_category: 'product_category_id',
};

type Props = {
  product?: Product | null;
  title?: string;
  onClose: () => void;
  onNotice: (message: string) => void;
};

const idText = (value?: number | string | null) =>
  value === null || value === undefined || value === '' ? '' : String(value);

// Port of live-repo productAndServices/products/ProductFormDialogContent.jsx (create and edit).
export default function ProductForm({ product = null, title, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, organizationHasSubscribed } = useAuth();
  const organizationId = useOrganizationId();
  const queryClient = useQueryClient();
  const isEditing = !!product?.id;
  const costCenters: { id: number; name: string }[] = useMemo(
    () => authOrganization?.costCenters ?? [],
    [authOrganization?.costCenters]
  );
  const [notice, setNotice] = useState('');
  const [categoryFormOpen, setCategoryFormOpen] = useState(false);
  const [unitFormOpen, setUnitFormOpen] = useState(false);

  // ---- Options (web ProductsProvider) ----
  const paramsQuery = useProductParams();
  const categoriesQuery = useProductCategoryOptions();
  const unitsQuery = useAllMeasurementUnits();
  const storesQuery = useStoreOptions(!isEditing);
  const ledgerOptions = useLedgerOptions(STOCK_COMPLEMENT_LEDGER_GROUPS, !isEditing);
  const params = paramsQuery.data;

  const categoryOptions = useMemo(
    () =>
      (categoriesQuery.data ?? []).map((category) => ({
        value: String(category.id),
        label: category.name,
      })),
    [categoriesQuery.data]
  );
  const unitOptions = useMemo(
    () =>
      (unitsQuery.data ?? []).map((unit) => ({ value: String(unit.id), label: unitLabel(unit) })),
    [unitsQuery.data]
  );
  const typeOptions = useMemo(
    () =>
      [
        'Inventory',
        'Non-Inventory',
        'Service',
        ...(organizationHasSubscribed(MODULES.ASSET_REGISTER) ? ['Asset'] : []),
      ].map((type) => ({ value: type, label: f.types[type as keyof typeof f.types] ?? type })),
    [organizationHasSubscribed]
  );
  // Web lists the main stores only (the store_options tree's top level).
  const storeOptions = useMemo(
    () => (storesQuery.data ?? []).map((store) => ({ value: String(store.id), label: store.name })),
    [storesQuery.data]
  );
  const costCenterOptions = useMemo(
    () =>
      costCenters.map((costCenter) => ({ value: String(costCenter.id), label: costCenter.name })),
    [costCenters]
  );

  const schema = useMemo(() => buildSchema(isEditing), [isEditing]);
  const { control, handleSubmit, setValue, setError, clearErrors } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      product_category_id: idText(product?.product_category_id),
      type: product?.type ?? '',
      item_name: product?.item_name ?? '',
      brand: product?.brand ?? '',
      model: product?.model ?? '',
      sku: product?.sku ?? '',
      specifications: product?.specifications ?? '',
      measurement_unit_id: idText(product?.measurement_unit_id),
      vat_exempted: product ? Number(product.vat_exempted) === 1 : false,
      description: product?.description ?? '',
      cost_center_id: costCenters.length === 1 ? String(costCenters[0].id) : '',
      stock_complement_ledger_id: '',
      opening_balance_date: null,
      store_id: '',
      opening_balance: null,
      unit_cost: null,
    },
  });
  const type = useWatch({ control, name: 'type' });
  const isInventory = type === 'Inventory';

  // ---- Save (add / update) ----
  const mutation = useMutation({
    mutationFn: (payload: ProductPayload) =>
      isEditing ? productsApi.update({ ...payload, id: product!.id }) : productsApi.create(payload),
    onSuccess: (data) => {
      onClose();
      onNotice(data?.message ?? '');
      invalidateProducts(queryClient, organizationId, { withParams: true });
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) => {
        const formField = SERVER_FIELD[field] ?? (field as keyof FormValues);
        setError(formField, { type: 'server', message });
      });
      setNotice(getErrorMessage(error, f.messages.checkInformation));
    },
  });

  const submit = handleSubmit((values) => {
    const unitCost = numberOrNull(null, values.unit_cost);
    mutation.mutate({
      ...(isEditing ? { id: product!.id } : {}),
      item_name: values.item_name,
      product_category_id: Number(values.product_category_id),
      type: values.type,
      measurement_unit_id: Number(values.measurement_unit_id),
      brand: values.brand || null,
      model: values.model || null,
      sku: values.sku || null,
      specifications: values.specifications || null,
      description: values.description || null,
      vat_exempted: values.vat_exempted,
      cost_center_id: values.cost_center_id ? Number(values.cost_center_id) : null,
      stock_complement_ledger_id: values.stock_complement_ledger_id
        ? Number(values.stock_complement_ledger_id)
        : null,
      store_id: values.store_id ? Number(values.store_id) : null,
      opening_balance: values.opening_balance,
      unit_cost: unitCost,
      opening_balance_date: values.opening_balance_date,
    });
  });

  // ---- Quick add measurement unit ----
  // Web MeasurementUnitForm hands back the unit it created (addNewUnit) and the product form
  // selects it. The masters form refreshes the unit options itself.
  const selectAddedUnit = (unit: MeasurementUnit) => {
    setValue('measurement_unit_id', String(unit.id), { shouldValidate: true, shouldDirty: true });
    setNotice(dictionary.masters.common.created);
  };

  const clearButton = (onPress: () => void) => (
    <IconButton
      icon="close"
      style={styles.sideButton}
      accessibilityLabel={extra.actions.clear}
      onPress={onPress}
    />
  );

  return (
    <>
      <FormDialog
        title={title ?? f.title}
        cancelLabel={f.buttons.cancel}
        submitLabel={f.buttons.save}
        submitting={mutation.isPending}
        errorMessage={notice}
        onErrorDismiss={() => setNotice('')}
        onDismiss={onClose}
        onSubmit={() => void submit()}
      >
        <Controller
          control={control}
          name="product_category_id"
          render={({ field: { value }, fieldState: { error } }) => (
            <View style={styles.row}>
              <View style={styles.flex}>
                <SelectInput
                  label={f.labels.category}
                  options={categoryOptions}
                  value={value}
                  error={error?.message}
                  onChange={(option) =>
                    setValue('product_category_id', option.value, {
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
                accessibilityLabel={tips.quickAddCategory}
                onPress={() => setCategoryFormOpen(true)}
              />
            </View>
          )}
        />

        {isEditing ? (
          // Web disables the type once a product exists.
          <View style={styles.field}>
            <Text style={[styles.label, { color: palette.textSecondary }]}>{f.labels.type}</Text>
            <TextInput
              mode="outlined"
              disabled
              value={typeOptions.find((option) => option.value === type)?.label ?? type}
              outlineStyle={styles.outline}
              style={{ backgroundColor: palette.paper }}
            />
          </View>
        ) : (
          <Controller
            control={control}
            name="type"
            render={({ field: { value }, fieldState: { error } }) => (
              <SelectInput
                label={f.labels.type}
                options={typeOptions}
                value={value}
                error={error?.message}
                onChange={(option) =>
                  setValue('type', option.value, { shouldValidate: true, shouldDirty: true })
                }
              />
            )}
          />
        )}

        <FreeSoloField
          control={control}
          name="item_name"
          label={f.labels.itemName}
          options={params?.item_names ?? []}
        />
        <FreeSoloField
          control={control}
          name="brand"
          label={f.labels.brandOptional}
          options={params?.brands ?? []}
        />
        <FreeSoloField
          control={control}
          name="model"
          label={f.labels.modelOptional}
          options={params?.models ?? []}
        />
        <TextField
          control={control}
          name="sku"
          label={f.labels.skuOptional}
          autoCapitalize="none"
        />
        <FreeSoloField
          control={control}
          name="specifications"
          label={f.labels.specificationsOptional}
          options={params?.specifications ?? []}
        />

        <Controller
          control={control}
          name="measurement_unit_id"
          render={({ field: { value }, fieldState: { error } }) => (
            <View style={styles.row}>
              <View style={styles.flex}>
                <SelectInput
                  label={f.labels.primaryMeasurementUnit}
                  options={unitOptions}
                  value={value}
                  error={error?.message}
                  onChange={(option) =>
                    setValue('measurement_unit_id', option.value, {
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
                accessibilityLabel={tips.quickAddMeasurementUnit}
                onPress={() => setUnitFormOpen(true)}
              />
            </View>
          )}
        />

        <Controller
          control={control}
          name="vat_exempted"
          render={({ field: { value, onChange } }) => (
            <Checkbox.Item
              label={f.labels.vatExempted}
              status={value ? 'checked' : 'unchecked'}
              onPress={() => onChange(!value)}
              position="leading"
              labelStyle={styles.checkboxLabel}
            />
          )}
        />

        <TextField
          control={control}
          name="description"
          label={f.labels.descriptionOptional}
          multiline
          numberOfLines={2}
        />

        {!isEditing && isInventory ? (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
              {f.labels.openingBalanceDetails}
            </Text>

            <Controller
              control={control}
              name="cost_center_id"
              render={({ field: { value }, fieldState: { error } }) => (
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <SelectInput
                      label={f.labels.costCenter}
                      options={costCenterOptions}
                      value={value}
                      error={error?.message}
                      onChange={(option) =>
                        setValue('cost_center_id', option.value, {
                          shouldValidate: true,
                          shouldDirty: true,
                        })
                      }
                    />
                  </View>
                  {value
                    ? clearButton(() =>
                        setValue('cost_center_id', '', { shouldValidate: true, shouldDirty: true })
                      )
                    : null}
                </View>
              )}
            />

            <Controller
              control={control}
              name="stock_complement_ledger_id"
              render={({ field: { value }, fieldState: { error } }) => (
                <SelectInput
                  label={f.labels.stockComplementLedger}
                  options={ledgerOptions}
                  value={value}
                  error={error?.message}
                  onChange={(option) =>
                    setValue('stock_complement_ledger_id', option.value, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                />
              )}
            />

            <Controller
              control={control}
              name="opening_balance_date"
              render={({ field: { value }, fieldState: { error } }) => (
                <DateTimeInput
                  label={f.labels.asOf}
                  value={value}
                  minDate={authOrganization?.organization.recording_start_date}
                  error={error?.message}
                  onChange={(next) =>
                    setValue('opening_balance_date', next, {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
                  }
                />
              )}
            />

            <Controller
              control={control}
              name="store_id"
              render={({ field: { value }, fieldState: { error } }) => (
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <SelectInput
                      label={f.labels.store}
                      options={storeOptions}
                      value={value}
                      error={error?.message}
                      onChange={(option) =>
                        setValue('store_id', option.value, {
                          shouldValidate: true,
                          shouldDirty: true,
                        })
                      }
                    />
                  </View>
                  {value
                    ? clearButton(() => {
                        // Web: clearing the store clears the opening balance and unit cost errors.
                        clearErrors(['opening_balance', 'unit_cost']);
                        setValue('store_id', '', { shouldValidate: true, shouldDirty: true });
                      })
                    : null}
                </View>
              )}
            />

            <TextField
              control={control}
              name="opening_balance"
              label={f.labels.openingBalance}
              keyboardType="decimal-pad"
            />
            <AmountField control={control} name="unit_cost" label={f.labels.unitCost} />
          </View>
        ) : null}
      </FormDialog>

      {categoryFormOpen ? (
        // Web swaps the dialog content for the category form; a stacked dialog keeps what the
        // user already typed in the product form.
        <ProductCategoryForm onClose={() => setCategoryFormOpen(false)} onNotice={setNotice} />
      ) : null}
      {unitFormOpen ? (
        <MeasurementUnitForm
          visible
          unit={null}
          onDismiss={() => setUnitFormOpen(false)}
          onSaved={selectAddedUnit}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  flex: { flex: 1 },
  // Lines the side button up with the input (the field label sits above it).
  sideButton: { marginTop: 25 },
  field: { marginBottom: 8 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  checkboxLabel: { textAlign: 'left' },
  section: { gap: 4, marginTop: 8 },
  sectionTitle: { fontFamily: fonts.semiBold, fontSize: 16, marginBottom: 8 },
});
