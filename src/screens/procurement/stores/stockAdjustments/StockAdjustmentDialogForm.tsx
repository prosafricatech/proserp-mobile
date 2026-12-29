import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { Controller, useFieldArray, useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import {
  Button,
  Divider,
  HelperText,
  IconButton,
  ProgressBar,
  Switch,
  Text,
  TextInput,
} from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../api/client';
import { productsApi } from '../../../../api/modules/procurement/products/services';
import {
  stockAdjustmentsApi,
  type StockAdjustmentDetails,
  type StockAdjustmentPayload,
} from '../../../../api/modules/procurement/stockAdjustments/services';
import type { Store } from '../../../../api/modules/procurement/stores/types';
import type { PickedFile } from '../../../../api/upload';
import { useAuth } from '../../../../auth/AuthProvider';
import { applyServerErrors } from '../../../../auth/serverErrors';
import { formatCommaSeparatedValue } from '../../../../components/form/AmountField';
import {
  costCenterOptions,
  type CostCenterLike,
} from '../../../../components/form/costCenterOptions';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import SelectField, { SelectInput } from '../../../../components/form/SelectField';
import TextField from '../../../../components/form/TextField';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useLedgerOptions } from '../../../accounts/ledgers/forms/useLedgerOptions';
import { readableDate } from '../../../dashboard/format';
import { productOptionLabel, useProductOptions } from '../../shared/useProcurementOptions';
import ReadOnlyField from '../inventoryTransfer/shared/ReadOnlyField';
import StoreOpsDialog from '../inventoryTransfer/shared/StoreOpsDialog';
import {
  invalidateStoreStock,
  productBalancesKey,
  stockAdjustmentKeys,
} from '../inventoryTransfer/shared/storeOpsQueries';

// Port of live-repo stockAdjustments/StockAdjustmentDialogForm.jsx (new and edit).

const s = dictionary.procurement.forms.stores.stockAdjustment;
const x = dictionary.procurementExtra.storeOps;

const REASONS = [
  'Opening balance',
  'Stock-taking',
  'Returned goods',
  'Write-offs',
  'Internal',
  'Waste',
  'Others',
];
const reasonLabel = (reason: string) =>
  (s.reasons as Record<string, string | undefined>)[reason] || reason;

const STOCK_COMPLEMENT_LEDGER_GROUPS = ['Capital', 'Expenses', 'Accounts Payable'];

type ItemValues = {
  product_id: number;
  actual_stock: string;
  current_stock: number | string;
  average_cost: string;
  unit_symbol: string;
  description: string;
};

type AdjustmentValues = {
  reason: string;
  cost_center_id: string | null;
  adjustment_date: string | null;
  stock_complement_ledger_id: string | null;
  narration: string;
  reference: string;
  items: ItemValues[];
};

// Web itemTemplate.
const ITEM_TEMPLATE: ItemValues = {
  product_id: 0,
  actual_stock: '',
  current_stock: 0,
  average_cost: '0',
  unit_symbol: '',
  description: '',
};

const SERVER_FIELDS = [
  'reason',
  'cost_center_id',
  'adjustment_date',
  'stock_complement_ledger_id',
  'narration',
  'reference',
] as const;

const asText = (value: unknown) => (value === null || value === undefined ? '' : String(value));

type Props = {
  // Passed in because this renders in a portal (outside the store profile provider).
  activeStore: Store;
  stockAdjustment?: StockAdjustmentDetails;
  onClose: () => void;
  onSaved: (message: string) => void;
};

export default function StockAdjustmentDialogForm({
  activeStore,
  stockAdjustment,
  onClose,
  onSaved,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const orgId = authOrganization?.organization.id;
  const v = s.errors.validation;
  const movements = stockAdjustment?.inventory_movements ?? [];

  // ---- Form state ----
  // Web reasonSelectorDisabled: date, reason and cost center lock once a product is picked.
  const [reasonLocked, setReasonLocked] = useState(!!stockAdjustment);
  const [excelMode, setExcelMode] = useState(false);
  const [excelFile, setExcelFile] = useState<PickedFile | null>(null);
  const [pickingIndex, setPickingIndex] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [initialDate] = useState(() => dayjs().toISOString());
  // Web keeps the store the form was opened from.
  const [storeId] = useState(activeStore.id);

  const schema = yup.object({
    reason: yup.string().required(v.reason.required),
    adjustment_date: yup.string().nullable().required(v.adjustmentDate.required),
    cost_center_id: yup.string().nullable().required(v.costCenter.required),
    stock_complement_ledger_id: yup.string().nullable().required(v.stockComplementLedger.required),
    narration: yup.string().required(v.narration.required),
    ...(!excelMode && {
      items: yup.array().of(
        yup.object({
          product_id: yup.number().required(v.product.required).positive(v.product.required),
          actual_stock: yup
            .number()
            .required(v.actualStock.required)
            .typeError(v.actualStock.required),
          average_cost: yup
            .number()
            .required(v.averageCost.required)
            .positive(v.averageCost.required)
            .typeError(v.averageCost.required),
        })
      ),
    }),
  });

  const { control, handleSubmit, setValue, getValues, setError } = useForm<AdjustmentValues>({
    resolver: yupResolver(schema) as unknown as Resolver<AdjustmentValues>,
    defaultValues: {
      reason: stockAdjustment ? stockAdjustment.reason : 'Stock-taking',
      cost_center_id:
        movements[0]?.cost_center_id != null ? String(movements[0].cost_center_id) : null,
      adjustment_date: stockAdjustment ? stockAdjustment.adjustment_date : initialDate,
      stock_complement_ledger_id: stockAdjustment?.stock_complement_ledger?.id
        ? String(stockAdjustment.stock_complement_ledger.id)
        : null,
      narration: stockAdjustment?.narration ?? '',
      // WEB-QUIRK: web never loads the saved reference into this field, so saving an edit
      // sends it empty.
      reference: '',
      items: stockAdjustment
        ? movements.map((movement) => ({
            product_id: Number(movement.product_id ?? movement.product?.id ?? 0),
            actual_stock: asText(movement.actual_stock),
            current_stock: movement.balance_before ?? 0,
            average_cost: asText(movement.average_cost),
            unit_symbol: movement.product?.measurement_unit?.symbol ?? '',
            description: asText(movement.description),
          }))
        : [ITEM_TEMPLATE],
    },
  });
  const { fields, append, remove, replace } = useFieldArray({ control, name: 'items' });
  const items = useWatch({ control, name: 'items' });
  const reason = useWatch({ control, name: 'reason' });
  const costCenterId = useWatch({ control, name: 'cost_center_id' });
  const adjustmentDate = useWatch({ control, name: 'adjustment_date' });

  // ---- Options ----
  const productsQuery = useProductOptions();
  const ledgerOptions = useLedgerOptions(STOCK_COMPLEMENT_LEDGER_GROUPS, true);
  // Products already in the store: hidden when recording an opening balance.
  const existedQuery = useQuery({
    queryKey: stockAdjustmentKeys.existedProducts(orgId, storeId),
    queryFn: () => stockAdjustmentsApi.existedProducts(storeId),
    enabled: !stockAdjustment,
  });

  const userCostCenters = (authOrganization?.costCenters ?? []) as CostCenterLike[];
  const costCenterChoices = costCenterOptions(userCostCenters);
  const excludedProductIds =
    reason === 'Opening balance' && !stockAdjustment
      ? new Set((existedQuery.data ?? []).map((product) => product.product_id))
      : new Set<number>();
  const productChoices = (productsQuery.data ?? [])
    .filter((product) => !excludedProductIds.has(product.id))
    .map((product) => ({ value: String(product.id), label: productOptionLabel(product) }));
  const reasonChoices = REASONS.map((option) => ({ value: option, label: reasonLabel(option) }));
  const recordingStart = authOrganization?.organization.recording_start_date;

  // ---- Mutation ----
  const saveMutation = useMutation({
    mutationFn: (payload: StockAdjustmentPayload) =>
      stockAdjustment
        ? stockAdjustmentsApi.update({ ...payload, id: stockAdjustment.id })
        : stockAdjustmentsApi.create(payload),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: stockAdjustmentKeys.all(orgId) });
      void invalidateStoreStock(queryClient, orgId);
      onSaved(data?.message ?? '');
      onClose();
    },
    onError: (error) => {
      applyServerErrors(error, setError, SERVER_FIELDS);
      setErrorMessage(getErrorMessage(error, x.common.somethingWentWrong));
    },
  });

  // ---- Product picked (web ProductSelect onChange) ----
  const pickProduct = async (index: number, productId: string) => {
    const product = productsQuery.data?.find((option) => String(option.id) === productId);
    if (!product) return;
    setValue(`items.${index}.unit_symbol`, product.unit_symbol ?? '');
    const selectedCostCenter = getValues('cost_center_id');
    const params = {
      productId: product.id,
      costCenterId: selectedCostCenter === null ? null : Number(selectedCostCenter),
      storeIds: [storeId],
      as_at: getValues('adjustment_date') ?? undefined,
    };
    setPickingIndex(index);
    try {
      const balances = await queryClient.fetchQuery({
        queryKey: productBalancesKey(orgId, params),
        queryFn: () => productsApi.storeBalances(params),
        staleTime: 0,
      });
      setReasonLocked(true);
      const currentStock = balances?.stock_balances?.find(
        (stock) =>
          Number(stock.store_id) === storeId &&
          Number(stock.cost_center_id) === Number(selectedCostCenter)
      );
      setValue(`items.${index}.current_stock`, currentStock?.balance ? currentStock.balance : 0, {
        shouldValidate: true,
        shouldDirty: true,
      });
      setValue(`items.${index}.product_id`, product.id, {
        shouldValidate: true,
        shouldDirty: true,
      });
      setValue(
        `items.${index}.average_cost`,
        String(currentStock?.unit_cost ? currentStock.unit_cost : 0)
      );
    } catch (error) {
      setErrorMessage(getErrorMessage(error, x.common.somethingWentWrong));
    } finally {
      setPickingIndex(null);
    }
  };

  const pickExcel = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: '*/*',
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.length) return;
    const asset = result.assets[0];
    setExcelFile({
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType ?? 'application/octet-stream',
    });
  };

  // ---- Submit ----
  const onSubmit = handleSubmit((values) => {
    const base = {
      reason: values.reason,
      cost_center_id: Number(values.cost_center_id),
      adjustment_date: values.adjustment_date ?? '',
      store_id: storeId,
      stock_complement_ledger_id: Number(values.stock_complement_ledger_id),
      narration: values.narration,
      reference: values.reference,
    };
    if (stockAdjustment) {
      // Web sends the loaded movements back with the edited fields.
      saveMutation.mutate({
        ...base,
        id: stockAdjustment.id,
        items: values.items.map((item, index) => ({
          ...movements[index],
          product_id: item.product_id,
          actual_stock: item.actual_stock,
          average_cost: item.average_cost,
          description: item.description,
        })),
      });
      return;
    }
    saveMutation.mutate({
      ...base,
      items: values.items.map((item) => ({ ...item })),
      stock_excel: excelMode ? excelFile : null,
    });
  });

  const title = stockAdjustment
    ? format(s.titles.edit, { adjustmentNo: stockAdjustment.adjustmentNo })
    : format(s.titles.new, { storeName: activeStore.name || '' });
  const costCenterName =
    costCenterChoices.find((option) => option.value === costCenterId)?.label ??
    movements[0]?.cost_center?.name ??
    '';

  return (
    <StoreOpsDialog
      title={title}
      cancelLabel={s.buttons.cancel}
      onDismiss={onClose}
      submitting={saveMutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      actions={[{ key: 'submit', label: s.buttons.submit, onPress: () => void onSubmit() }]}
    >
      {stockAdjustment || reasonLocked ? (
        <ReadOnlyField
          label={s.labels.adjustmentDate}
          value={adjustmentDate ? readableDate(adjustmentDate) : ''}
        />
      ) : (
        <Controller
          control={control}
          name="adjustment_date"
          render={({ field, fieldState }) => (
            <DateTimeInput
              label={s.labels.adjustmentDate}
              value={field.value}
              onChange={field.onChange}
              minDate={recordingStart ?? null}
              maxDate={dayjs().toISOString()}
              error={fieldState.error?.message}
            />
          )}
        />
      )}

      {reasonLocked ? (
        <ReadOnlyField label={s.labels.reason} value={reasonLabel(reason)} />
      ) : (
        <SelectField
          control={control}
          name="reason"
          label={s.labels.reason}
          options={reasonChoices}
        />
      )}

      <TextField control={control} name="reference" label={s.labels.reference} />

      {reasonLocked ? (
        <ReadOnlyField label={s.labels.costCenter} value={costCenterName} />
      ) : (
        <SelectField
          control={control}
          name="cost_center_id"
          label={s.labels.costCenter}
          options={costCenterChoices}
        />
      )}

      <SelectField
        control={control}
        name="stock_complement_ledger_id"
        label={s.labels.stockComplementLedger}
        options={ledgerOptions}
      />

      {/* WEB-QUIRK: the switch also shows when editing; turning it on clears the lines. */}
      <View style={styles.switchRow}>
        <Text style={{ color: palette.textPrimary }}>{s.labels.importExcel}</Text>
        <Switch
          value={excelMode}
          accessibilityLabel={s.labels.importExcel}
          onValueChange={(next) => {
            setExcelMode(next);
            if (next) replace([]);
          }}
        />
      </View>

      {!excelMode
        ? fields.map((field, index) => {
            const movement = movements[index];
            const item = items?.[index] ?? ITEM_TEMPLATE;
            const unitSymbol = stockAdjustment
              ? (movement?.product?.measurement_unit?.symbol ?? '')
              : item.unit_symbol;
            const currentStock = stockAdjustment ? movement?.balance_before : item.current_stock;
            const stockChange = stockAdjustment
              ? movement?.type === 'in'
                ? Number(movement?.quantity)
                : -Number(movement?.quantity)
              : (parseFloat(String(item.actual_stock)) || 0) -
                (parseFloat(String(item.current_stock)) || 0);

            return (
              <View key={field.id} style={styles.item}>
                <View style={styles.itemHead}>
                  <Text style={[styles.itemIndex, { color: palette.textSecondary }]}>
                    {index + 1}.
                  </Text>
                  {fields.length > 1 && !stockAdjustment ? (
                    <IconButton
                      icon="close-box"
                      size={20}
                      iconColor={palette.error}
                      accessibilityLabel={dictionary.tooltips.removeRow}
                      onPress={() => remove(index)}
                    />
                  ) : null}
                </View>

                {stockAdjustment ? (
                  <ReadOnlyField
                    label={x.common.selectProduct}
                    value={movement?.product?.name ?? ''}
                  />
                ) : existedQuery.isFetching ? (
                  <ProgressBar indeterminate color={palette.primary} style={styles.progress} />
                ) : (
                  <Controller
                    control={control}
                    name={`items.${index}.product_id`}
                    render={({ fieldState }) => (
                      <SelectInput
                        label={x.common.selectProduct}
                        options={productChoices}
                        value={item.product_id ? String(item.product_id) : ''}
                        error={fieldState.error?.message}
                        onChange={(option) => void pickProduct(index, option.value)}
                      />
                    )}
                  />
                )}
                {pickingIndex === index ? (
                  <ProgressBar indeterminate color={palette.primary} style={styles.progress} />
                ) : null}

                <TextField
                  control={control}
                  name={`items.${index}.description`}
                  label={s.labels.description}
                />

                <ReadOnlyField
                  label={s.labels.currentStock}
                  value={asText(currentStock)}
                  suffix={unitSymbol || undefined}
                />

                {stockAdjustment ? (
                  <ReadOnlyField
                    label={s.labels.actualStock}
                    value={item.actual_stock}
                    suffix={unitSymbol || undefined}
                  />
                ) : (
                  <Controller
                    control={control}
                    name={`items.${index}.actual_stock`}
                    render={({ field: input, fieldState }) => (
                      <View>
                        <Text style={[styles.label, { color: palette.textSecondary }]}>
                          {s.labels.actualStock}
                        </Text>
                        <TextInput
                          mode="outlined"
                          value={input.value}
                          onChangeText={input.onChange}
                          onBlur={input.onBlur}
                          keyboardType="decimal-pad"
                          error={!!fieldState.error}
                          accessibilityLabel={s.labels.actualStock}
                          outlineStyle={styles.outline}
                          outlineColor={palette.divider}
                          activeOutlineColor={palette.primary}
                          textColor={palette.textPrimary}
                          style={{ backgroundColor: palette.paper }}
                          right={unitSymbol ? <TextInput.Affix text={unitSymbol} /> : undefined}
                        />
                        <HelperText type="error" visible={!!fieldState.error}>
                          {fieldState.error?.message}
                        </HelperText>
                      </View>
                    )}
                  />
                )}

                <ReadOnlyField label={s.labels.changeInStock} value={String(stockChange)} />

                <Controller
                  control={control}
                  name={`items.${index}.average_cost`}
                  render={({ field: input, fieldState }) => (
                    <View>
                      <Text style={[styles.label, { color: palette.textSecondary }]}>
                        {s.labels.averageCost}
                      </Text>
                      <TextInput
                        mode="outlined"
                        value={formatCommaSeparatedValue(input.value)}
                        onChangeText={(text) => {
                          const raw = text.replace(/,/g, '');
                          // Web: an emptied field becomes 0.
                          if (raw === '') input.onChange('0');
                          else if (/^\d*\.?\d*$/.test(raw)) input.onChange(raw);
                        }}
                        onBlur={input.onBlur}
                        keyboardType="decimal-pad"
                        error={!!fieldState.error}
                        accessibilityLabel={s.labels.averageCost}
                        outlineStyle={styles.outline}
                        outlineColor={palette.divider}
                        activeOutlineColor={palette.primary}
                        textColor={palette.textPrimary}
                        style={{ backgroundColor: palette.paper }}
                      />
                      <HelperText type="error" visible={!!fieldState.error}>
                        {fieldState.error?.message}
                      </HelperText>
                    </View>
                  )}
                />
                <Divider />
              </View>
            );
          })
        : null}

      {!excelMode && !stockAdjustment ? (
        <View style={styles.addRow}>
          <Button
            mode="outlined"
            icon="plus"
            compact
            accessibilityHint={dictionary.tooltips.addRow}
            onPress={() => append({ ...ITEM_TEMPLATE })}
          >
            {s.buttons.add}
          </Button>
        </View>
      ) : null}

      {excelMode ? (
        <View style={styles.excel}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>
            {s.labels.stockExcel}
          </Text>
          <View style={styles.excelRow}>
            <Button mode="outlined" icon="file-upload-outline" onPress={() => void pickExcel()}>
              {x.adjustments.excel.chooseFile}
            </Button>
            <Text style={[styles.flex, { color: palette.textPrimary }]} numberOfLines={1}>
              {excelFile?.name ?? x.adjustments.excel.noFile}
            </Text>
          </View>
        </View>
      ) : null}

      <TextField
        control={control}
        name="narration"
        label={s.labels.narration}
        multiline
        numberOfLines={2}
      />
    </StoreOpsDialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  item: { gap: 4, paddingTop: 4 },
  itemHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  itemIndex: { fontFamily: fonts.semiBold, paddingVertical: 8 },
  progress: { marginVertical: 12 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  addRow: { flexDirection: 'row', justifyContent: 'flex-end', paddingVertical: 8 },
  excel: { gap: 4, paddingVertical: 8 },
  excelRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
