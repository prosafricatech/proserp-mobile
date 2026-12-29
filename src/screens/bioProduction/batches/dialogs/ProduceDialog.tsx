// Port of live-repo bioProduction/batches/dialogs/ProduceDialog.tsx: produce collected from
// animals that stay in the batch (eggs from laying hens), or, with a record, a correction of the
// latest collection. The cost shown (money users only) is what the stock will go in at: the
// flock's running cost since the last collection plus its depreciation.

import { yupResolver } from '@hookform/resolvers/yup';
import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Divider, Text } from 'react-native-paper';
import * as yup from 'yup';
import { batchesApi } from '../../../../api/modules/bioProduction/batches/services';
import type { BatchProduce } from '../../../../api/modules/bioProduction/types';
import { useAuth } from '../../../../auth/AuthProvider';
import TextField from '../../../../components/form/TextField';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import InlineAlert from '../../../../components/common/InlineAlert';
import { bioKeys } from '../../bioQueries';
import { FormNumber } from '../../shared/NumberField';
import { animalText } from '../../shared/animalText';
import { nowStamp } from '../../shared/dateTime';
import { useBioAccess } from '../../shared/useBioAccess';
import { useFarmCategories } from '../../shared/useFarmCategories';
import { useSpeciesProducts } from '../../shared/useSpeciesProducts';
import { money } from '../batchFormat';
import ActionDialog, {
  FormDate,
  showFieldErrors,
  useBatchAction,
  type BatchDialogProps,
} from './ActionDialog';
import { ProductPicker, StorePicker } from '../../shared/BioPickers';

const text = dictionary.bioProduction.batches;
const dialog = text.dialogs.produce;

const INVENTORY = ['Inventory'];

const schema = yup.object({
  collection_date: yup.string().required(text.validation.dateRequired),
  product_id: yup
    .number()
    .typeError(text.validation.productRequired)
    .required(text.validation.productRequired),
  store_id: yup
    .number()
    .typeError(text.validation.storeRequired)
    .required(text.validation.storeRequired),
  product_quantity: yup
    .number()
    .typeError(text.validation.numberInvalid)
    .moreThan(0, text.validation.numberInvalid)
    .required(text.validation.numberInvalid),
  remarks: yup.string().nullable(),
});

type FormValues = {
  collection_date: string;
  product_id: number | null;
  store_id: number | null;
  product_quantity: string;
  remarks: string;
};

type Props = BatchDialogProps & { record?: BatchProduce | null };

export default function ProduceDialog({ batch, record = null, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const { finance } = useBioAccess();
  const categories = useFarmCategories(batch.farm_id);
  const speciesProducts = useSpeciesProducts(batch.species_template_id);

  const { control, handleSubmit, setError } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: record
      ? {
          collection_date: record.collection_date,
          product_id: record.product_id,
          store_id: record.store_id,
          product_quantity: String(Number(record.product_quantity)),
          remarks: record.remarks ?? '',
        }
      : {
          collection_date: nowStamp(),
          product_id: null,
          store_id: null,
          product_quantity: '',
          remarks: '',
        },
  });
  const date = useWatch({ control, name: 'collection_date' });
  const quantity = Number(useWatch({ control, name: 'product_quantity' }));

  const { data: cost, isFetching } = useQuery({
    queryKey: bioKeys.batches.produceCost(organizationId, batch.id, date),
    queryFn: () => batchesApi.produceCostPreview(batch.id, date),
    enabled: organizationId != null && !!date && !record,
  });

  const { mutate, isPending, error, reset } = useBatchAction(
    batch.id,
    (data: FormValues) => {
      const body = {
        collection_date: data.collection_date,
        product_id: Number(data.product_id),
        store_id: Number(data.store_id),
        product_quantity: Number(data.product_quantity),
        remarks: data.remarks,
      };

      return record
        ? batchesApi.updateProduce({ id: batch.id, collectionId: record.id, ...body })
        : batchesApi.collectProduce({ id: batch.id, ...body });
    },
    { onDone: onClose, onNotice, onFieldErrors: showFieldErrors(setError) }
  );

  const unitCost = cost && quantity > 0 ? cost.cost / quantity : null;

  const row = (label: string, value: string, bold = false) => (
    <View style={styles.costRow}>
      <Text style={[styles.costLabel, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[styles.costValue, bold && styles.bold, { color: palette.textPrimary }]}>
        {value}
      </Text>
    </View>
  );

  return (
    <ActionDialog
      title={record ? dialog.editTitle : dialog.title}
      help={animalText(dialog.help, batch.species_template?.count_label)}
      loading={isPending}
      error={error}
      onErrorDismiss={reset}
      onClose={onClose}
      onSubmit={handleSubmit((data) => mutate(data))}
    >
      <FormDate
        control={control}
        name="collection_date"
        label={text.labels.date}
        minDate={cost?.last_collection_date ?? batch.current_stage?.start_date}
      />
      <Controller
        name="product_id"
        control={control}
        render={({ field, fieldState }) => (
          <ProductPicker
            label={dialog.product}
            allowedTypes={INVENTORY}
            allowedCategoryIds={categories.output}
            requiredProducts={speciesProducts}
            value={field.value}
            error={fieldState.error?.message}
            onChange={(product) => field.onChange(product?.id ?? null)}
          />
        )}
      />
      <Controller
        name="store_id"
        control={control}
        render={({ field, fieldState }) => (
          <StorePicker
            label={dialog.store}
            value={field.value}
            onChange={field.onChange}
            saved={record?.store}
            error={fieldState.error?.message}
          />
        )}
      />
      <FormNumber control={control} name="product_quantity" label={dialog.quantity} />
      <TextField control={control} name="remarks" label={text.labels.remarks} multiline />

      {finance ? (
        <View
          style={[styles.costBox, { borderColor: palette.divider, opacity: isFetching ? 0.6 : 1 }]}
        >
          <Text style={[styles.overline, { color: palette.textSecondary }]}>
            {dialog.costTitle}
          </Text>
          {record ? (
            <Text style={[styles.costLabel, { color: palette.textSecondary }]}>
              {dialog.recalculated}
            </Text>
          ) : cost ? (
            <View style={styles.costRows}>
              {row(dialog.running, money(cost.running_cost))}
              {row(
                format(dialog.depreciation, { days: String(cost.days) }),
                money(cost.depreciation)
              )}
              <Divider />
              {row(dialog.total, money(cost.cost), true)}
              {row(dialog.perUnit, unitCost == null ? '—' : money(unitCost), true)}
              {row(dialog.carried, money(cost.carrying_value))}
              {cost.days_left === 0 ? (
                <InlineAlert severity="info">{dialog.fullyDepreciated}</InlineAlert>
              ) : null}
            </View>
          ) : (
            <Text style={[styles.costLabel, { color: palette.textSecondary }]}>—</Text>
          )}
        </View>
      ) : null}
    </ActionDialog>
  );
}

const styles = StyleSheet.create({
  costBox: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 4 },
  overline: { fontSize: 12, letterSpacing: 1, textTransform: 'uppercase' },
  costRows: { gap: 4, marginTop: 4 },
  costRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  costLabel: { fontSize: 14, flexShrink: 1 },
  costValue: { fontSize: 14 },
  bold: { fontFamily: fonts.bold },
});
