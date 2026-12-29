import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../api/client';
import type { ProductOption } from '../../../api/modules/processApproval/requisitions/services';
import { productsApi } from '../../../api/modules/procurement/products/services';
import FormDialog from '../../../components/common/FormDialog';
import { SelectInput } from '../../../components/form/SelectField';
import { dictionary } from '../../../i18n';
import { productOptionLabel, useProductOptions } from '../shared/useProcurementOptions';
import ProductMultiSelect from './ProductMultiSelect';
import { invalidateProducts, useOrganizationId } from './productsShared';

const t = dictionary.procurement.products.mergeForm;
const v = t.errors.validation;
const extra = dictionary.procurementExtra.products;

const schema = yup.object({
  remaining_product_id: yup
    .number()
    .required(v.remaining_product_id.required)
    .typeError(v.remaining_product_id.typeError),
  dissolved_products_ids: yup
    .array()
    .required(v.dissolved_products_ids.required)
    .min(1, v.dissolved_products_ids.min),
});

type FormValues = {
  remaining_product_id: number | null;
  dissolved_products_ids: number[];
};

type Props = {
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo products/ProductsMergeForm.jsx: merge the products to dissolve into the
// product to remain. Only products of the remaining product's type can be dissolved.
export default function ProductsMergeForm({ onClose, onNotice }: Props) {
  const organizationId = useOrganizationId();
  const queryClient = useQueryClient();
  const [selectedRemainProduct, setSelectedRemainProduct] = useState<ProductOption | null>(null);
  const [selectedDissolveProducts, setSelectedDissolveProducts] = useState<ProductOption[]>([]);
  const [errorMessage, setErrorMessage] = useState('');

  // ---- Options ----
  const productOptionsQuery = useProductOptions();
  const productOptions = useMemo(() => productOptionsQuery.data ?? [], [productOptionsQuery.data]);
  const remainOptions = useMemo(
    () =>
      productOptions.map((product) => ({
        value: String(product.id),
        label: productOptionLabel(product),
      })),
    [productOptions]
  );
  const dissolveOptions = useMemo(
    () =>
      selectedRemainProduct
        ? productOptions
            .filter((product) => product.id !== selectedRemainProduct.id)
            .filter((product) => product.type === selectedRemainProduct.type)
        : productOptions,
    [productOptions, selectedRemainProduct]
  );

  const {
    handleSubmit,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: { remaining_product_id: null, dissolved_products_ids: [] },
  });

  // ---- Merge ----
  const mergeProducts = useMutation({
    mutationFn: productsApi.merge,
    onSuccess: () => {
      onClose();
      onNotice(t.messages.createSuccess);
      invalidateProducts(queryClient, organizationId);
    },
    // Web has no error handler here (the dialog stays open silently); mobile shows why.
    onError: (error) => setErrorMessage(getErrorMessage(error, dictionary.masters.common.failed)),
  });

  // Web resets "Products To Dissolve" whenever the product to remain changes (useEffect);
  // mobile does it in the change handler.
  const changeRemainProduct = (product: ProductOption | null) => {
    if (product?.id) clearErrors('remaining_product_id');
    setSelectedRemainProduct(product);
    setValue('remaining_product_id', product ? product.id : null);
    setSelectedDissolveProducts([]);
    setValue('dissolved_products_ids', []);
  };

  const submit = handleSubmit((values) =>
    mergeProducts.mutate({
      remaining_product_id: Number(values.remaining_product_id),
      dissolved_products_ids: values.dissolved_products_ids,
    })
  );

  return (
    <FormDialog
      title={t.title}
      cancelLabel={t.buttons.cancel}
      submitLabel={t.buttons.merge}
      submitting={mergeProducts.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={() => void submit()}
    >
      <View style={styles.row}>
        <View style={styles.flex}>
          <SelectInput
            label={t.labels.productToRemain}
            options={remainOptions}
            value={selectedRemainProduct ? String(selectedRemainProduct.id) : ''}
            error={errors.remaining_product_id?.message}
            onChange={(option) =>
              changeRemainProduct(
                productOptions.find((product) => String(product.id) === option.value) ?? null
              )
            }
          />
        </View>
        {selectedRemainProduct ? (
          <IconButton
            icon="close"
            accessibilityLabel={extra.actions.clear}
            onPress={() => changeRemainProduct(null)}
            style={styles.clear}
          />
        ) : null}
      </View>

      <ProductMultiSelect
        label={t.labels.productToDissolve}
        options={dissolveOptions}
        value={selectedDissolveProducts}
        error={errors.dissolved_products_ids?.message}
        onChange={(products) => {
          clearErrors('dissolved_products_ids');
          setValue(
            'dissolved_products_ids',
            products.map((product) => product.id)
          );
          setSelectedDissolveProducts(products);
        }}
      />
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1 },
  clear: { marginTop: 25 },
});
