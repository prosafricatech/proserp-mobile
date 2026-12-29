import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, ProgressBar } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../../api/client';
import { lowStockThresholdsApi } from '../../../../../api/modules/procurement/stores/lowStockThresholds/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../../components/form/CostCenterMultiSelect';
import TextField from '../../../../../components/form/TextField';
import { dictionary } from '../../../../../i18n';
import { productOptionLabel, useProductOptions } from '../../../shared/useProcurementOptions';
import type { Store } from '../../../../../api/modules/procurement/stores/types';
import type { NoticeState } from '../../shared/Notice';
import OptionsMultiSelect from '../../shared/OptionsMultiSelect';
import { lowStockThresholdsKey } from '../../shared/storeKeys';

const t = dictionary.procurement.forms.stores.lowStockThreshold;

// WEB-QUIRK: product_ids starts as '' (so an untouched field fails with "Product is
// required"), but yup's array().required() accepts the empty list left after clearing a pick.
const schema = yup.object({
  product_ids: yup
    .array()
    .required(t.errors.validation.product.required)
    .typeError(t.errors.validation.product.required),
  threshold: yup
    .number()
    .positive(t.errors.validation.quantity.required)
    .required(t.errors.validation.quantity.required)
    .typeError(t.errors.validation.quantity.required),
  cost_center_ids: yup.array(),
});

type FormValues = {
  product_ids: number[] | '';
  threshold: string;
  cost_center_ids: (number | string)[];
};

// The add form of web LowStockThresholdDialogContent.jsx: products (Inventory only), the
// threshold quantity and optional cost centers. Web has no edit (its edit state never turns on).
export default function LowStockThresholdForm({
  activeStore,
  onNotice,
}: {
  // The store profile's active store (web useStoreProfile), passed in because this form
  // renders inside the dialog's Portal.
  activeStore: Store | null;
  onNotice: (notice: NoticeState) => void;
}) {
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>([]);

  const productsQuery = useProductOptions();
  const productOptions = useMemo(
    () =>
      (productsQuery.data ?? [])
        .filter((product) => product.type === 'Inventory')
        .map((product) => ({ value: String(product.id), label: productOptionLabel(product) })),
    [productsQuery.data]
  );

  const defaultValues: FormValues = { product_ids: '', threshold: '', cost_center_ids: [] };
  const { control, handleSubmit, setValue, reset } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues,
  });
  const productIds = useWatch({ control, name: 'product_ids' });

  const addThresholds = useMutation({
    mutationFn: lowStockThresholdsApi.create,
    onSuccess: (data) => {
      onNotice({ message: data?.message ?? '' });
      void queryClient.invalidateQueries({
        queryKey: lowStockThresholdsKey(authOrganization?.organization.id),
      });
      reset(defaultValues);
      setCostCenters([]);
    },
    onError: (error) => onNotice({ message: getErrorMessage(error), isError: true }),
  });

  const onSubmit = handleSubmit((values) =>
    addThresholds.mutate({
      store_id: activeStore!.id,
      product_ids: values.product_ids || [],
      threshold: Number(values.threshold),
      cost_center_ids: values.cost_center_ids,
    })
  );

  return (
    <View style={styles.form}>
      {addThresholds.isPending ? <ProgressBar indeterminate /> : null}
      <Controller
        control={control}
        name="product_ids"
        render={({ fieldState }) => (
          <OptionsMultiSelect
            label={t.labels.product}
            options={productOptions}
            values={Array.isArray(productIds) ? productIds.map(String) : []}
            error={fieldState.error?.message}
            onChange={(values) =>
              setValue('product_ids', values.map(Number), {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          />
        )}
      />
      <TextField
        control={control}
        name="threshold"
        label={t.labels.threshold}
        keyboardType="decimal-pad"
      />
      <CostCenterMultiSelect
        label={dictionary.procurementExtra.stores.lowStock.costCenter}
        value={costCenters}
        onChange={(value) => {
          setCostCenters(value);
          setValue(
            'cost_center_ids',
            value.map((costCenter) => costCenter.id),
            { shouldDirty: true, shouldValidate: true }
          );
        }}
      />
      <View style={styles.actions}>
        <Button
          mode="contained"
          loading={addThresholds.isPending}
          disabled={addThresholds.isPending}
          onPress={() => void onSubmit()}
        >
          {t.buttons.submit}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { paddingHorizontal: 16, paddingTop: 8, gap: 4 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', paddingVertical: 4 },
});
