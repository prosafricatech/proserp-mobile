import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import { getFieldErrors } from '../../../api/client';
import type { MeasurementUnit } from '../../../api/modules/masters/types';
import type { ProductOption } from '../../../api/modules/processApproval/requisitions/services';
import { productsApi } from '../../../api/modules/procurement/products/services';
import type { ProductPayload } from '../../../api/modules/procurement/products/types';
import { useAuth } from '../../../auth/AuthProvider';
import FormDialog from '../../../components/common/FormDialog';
import { SelectInput } from '../../../components/form/SelectField';
import TextField from '../../../components/form/TextField';
import { MODULES } from '../../../constants/modules';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import MeasurementUnitForm from '../../masters/measurementUnits/MeasurementUnitForm';
import { useProductCategoryOptions } from '../productCategories/productCategoriesShared';
import FreeSoloField from './FreeSoloField';
import {
  invalidateProducts,
  unitLabel,
  useAllMeasurementUnits,
  useOrganizationId,
  useProductParams,
} from './productsShared';

const f = dictionary.procurement.forms.products.form;
const q = dictionary.procurement.forms.products.quickAdd;
const v = q.errors.validation;

const PRODUCT_TYPES = ['Inventory', 'Non-Inventory', 'Service', 'Asset'];

// Select values are strings; web stores 0 for a cleared pick, so .min(1) reports "required".
const idOrZero = (value: unknown, original: unknown) =>
  original === '' || original === null || original === undefined ? 0 : value;

// Same rules as web ProductQuickAdd's validationSchema.
const schema = yup.object({
  item_name: yup.string().required(v.productName.required),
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
  type: yup.string().required(v.productType.required),
});

type FormValues = {
  product_category_id: string;
  type: string;
  item_name: string;
  brand: string;
  model: string;
  specifications: string;
  measurement_unit_id: string;
  sku: string;
  description: string;
};

const FORM_FIELDS = new Set<string>([
  'product_category_id',
  'type',
  'item_name',
  'brand',
  'model',
  'specifications',
  'measurement_unit_id',
  'sku',
  'description',
]);

type Props = {
  onClose: () => void;
  // Receives the product the backend created (web setAddedProduct), to select it in the caller.
  onAdded: (product: ProductOption) => void;
  // Web shows the backend success message once the quick add closes.
  onNotice?: (message: string) => void;
  // Web fixedType: register only this type (e.g. 'Asset' from the Asset Register), locked.
  fixedType?: string | null;
  // The heading web shows above the caller's inline quick add (the BOM forms' "Quick Output
  // Product Registration", for example); the generic quick add title otherwise.
  title?: string;
};

const backendMessage = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data?.message;

// Port of live-repo productAndServices/products/ProductQuickAdd.jsx. Web renders it inline in
// the calling form; mobile opens it as a full-screen form over the caller.
export function ProductQuickAdd({ onClose, onAdded, onNotice, fixedType = null, title }: Props) {
  const { palette } = useAppTheme();
  const { organizationHasSubscribed } = useAuth();
  const organizationId = useOrganizationId();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState('');
  const [unitFormOpen, setUnitFormOpen] = useState(false);

  // ---- Options ----
  const paramsQuery = useProductParams();
  const categoriesQuery = useProductCategoryOptions();
  const unitsQuery = useAllMeasurementUnits();
  const params = paramsQuery.data;

  const categoryOptions = useMemo(
    () =>
      (categoriesQuery.data ?? []).map((category) => ({
        value: String(category.id),
        label: category.name,
      })),
    [categoriesQuery.data]
  );
  const typeOptions = useMemo(
    () =>
      PRODUCT_TYPES.filter(
        (type) => type !== 'Asset' || organizationHasSubscribed(MODULES.ASSET_REGISTER)
      ).map((type) => ({ value: type, label: f.types[type as keyof typeof f.types] ?? type })),
    [organizationHasSubscribed]
  );
  const unitOptions = useMemo(
    () =>
      (unitsQuery.data ?? []).map((unit) => ({ value: String(unit.id), label: unitLabel(unit) })),
    [unitsQuery.data]
  );

  const { control, handleSubmit, setValue, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    // Web sets every field with shouldValidate, so errors update while typing.
    mode: 'onChange',
    defaultValues: {
      product_category_id: '',
      type: fixedType ?? '',
      item_name: '',
      brand: '',
      model: '',
      specifications: '',
      measurement_unit_id: '',
      sku: '',
      description: '',
    },
  });

  // ---- Add ----
  const addProduct = useMutation({
    mutationFn: (payload: ProductPayload) => productsApi.create(payload),
    onSuccess: (data) => {
      invalidateProducts(queryClient, organizationId, { withParams: true });
      onClose();
      if (data?.message) onNotice?.(data.message);
      if (data?.product) onAdded(data.product as ProductOption);
    },
    onError: (error) => {
      const fieldErrors = getFieldErrors(error);
      if (Object.keys(fieldErrors).length) {
        Object.entries(fieldErrors).forEach(([field, message]) => {
          if (FORM_FIELDS.has(field)) {
            setError(field as keyof FormValues, { type: 'server', message });
          }
        });
        setErrorMessage(backendMessage(error) || f.messages.checkInformation);
      } else {
        setErrorMessage(backendMessage(error) || q.messages.addFailed);
      }
    },
  });

  const submit = handleSubmit((values) =>
    addProduct.mutate({
      item_name: values.item_name,
      product_category_id: Number(values.product_category_id),
      type: values.type,
      measurement_unit_id: Number(values.measurement_unit_id),
      brand: values.brand || null,
      model: values.model || null,
      specifications: values.specifications || null,
      sku: values.sku || null,
      description: values.description || null,
      vat_exempted: false,
    })
  );

  // ---- Quick add measurement unit ----
  // Web MeasurementUnitForm hands back the unit it created (addNewUnit) and this form selects
  // it. The masters form refreshes the unit options itself.
  const selectAddedUnit = (unit: MeasurementUnit) => {
    setValue('measurement_unit_id', String(unit.id), { shouldValidate: true, shouldDirty: true });
    setErrorMessage(dictionary.masters.common.created);
  };

  return (
    <>
      <FormDialog
        title={title ?? dictionary.tooltips.quickAddNewProduct}
        cancelLabel={q.buttons.cancel}
        submitLabel={q.buttons.add}
        submitting={addProduct.isPending}
        errorMessage={errorMessage}
        onErrorDismiss={() => setErrorMessage('')}
        onDismiss={onClose}
        onSubmit={() => void submit()}
      >
        <Controller
          control={control}
          name="product_category_id"
          render={({ field: { value }, fieldState: { error } }) => (
            <SelectInput
              label={q.labels.productCategory}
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
          )}
        />

        {fixedType ? (
          // Web presets the fixed type and disables the field.
          <View style={styles.field}>
            <Text style={[styles.label, { color: palette.textSecondary }]}>{f.labels.type}</Text>
            <TextInput
              mode="outlined"
              disabled
              value={f.types[fixedType as keyof typeof f.types] ?? fixedType}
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
          label={q.labels.productName}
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
                  label={q.labels.measurementUnit}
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
                accessibilityLabel={dictionary.tooltips.quickAddMeasurementUnit}
                onPress={() => setUnitFormOpen(true)}
              />
            </View>
          )}
        />

        <TextField
          control={control}
          name="sku"
          label={f.labels.skuOptional}
          autoCapitalize="none"
        />
        <TextField
          control={control}
          name="description"
          label={f.labels.descriptionOptional}
          multiline
          numberOfLines={2}
        />
      </FormDialog>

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
});
