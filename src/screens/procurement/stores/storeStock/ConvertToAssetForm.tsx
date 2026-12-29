import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../api/client';
import {
  storeStockApi,
  type StockListItem as StockRow,
} from '../../../../api/modules/procurement/stores/stock/services';
import { useAuth } from '../../../../auth/AuthProvider';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import SelectField from '../../../../components/form/SelectField';
import TextField from '../../../../components/form/TextField';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { productOptionLabel, useProductOptions } from '../../shared/useProcurementOptions';
import { useStoreProfile } from '../profile/StoreProfileProvider';
import StoreFormDialog from '../shared/StoreFormDialog';
import { storeStockKey } from '../shared/storeKeys';

const t = dictionary.procurement.forms.stores.convertToAsset;
const validation = t.errors.validation;

const fmt = (amount?: number | null) =>
  Number(amount ?? 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// Past this many units web stops rendering one identification field per unit: the quantity is
// still convertible, the serials are edited per asset afterwards.
const MAX_IDENTIFICATION_FIELDS = 50;

type FormValues = {
  quantity: string;
  asset_product_id: string | null;
  cost_center_id: string | null;
  conversion_date: string | null;
  remarks: string;
};

type Props = {
  productStock: StockRow;
  onClose: () => void;
  onSaved: (message: string) => void;
};

// Port of live-repo storeStock/ConvertToAssetDialogContent.jsx: move units of an Inventory
// product out of the store into the asset register.
export default function ConvertToAssetForm({ productStock, onClose, onSaved }: Props) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const { activeStore } = useStoreProfile();
  const costCenters: { id: number; name: string }[] = authOrganization?.costCenters ?? [];
  const multiCostCenters = costCenters.length > 1;
  // With a single cost center there is no selector, but the stock-out still has to be
  // recorded on it.
  const onlyCostCenterId = costCenters.length === 1 ? String(costCenters[0].id) : null;
  const [identifications, setIdentifications] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState('');

  // ---------- options ----------
  const productsQuery = useProductOptions();
  const assetProducts = useMemo(
    () =>
      (productsQuery.data ?? [])
        .filter((product) => product.type === 'Asset')
        .map((product) => ({
          value: String(product.id),
          label: productOptionLabel(product, false),
        })),
    [productsQuery.data]
  );
  const costCenterOptions = costCenters.map((costCenter) => ({
    value: String(costCenter.id),
    label: costCenter.name,
  }));

  // ---------- form ----------
  const schema = useMemo(
    () =>
      yup.object({
        quantity: yup
          .number()
          .typeError(validation.quantity.required)
          .required(validation.quantity.required)
          .integer(validation.quantity.integer)
          .positive(validation.quantity.positive)
          .max(
            productStock.balance,
            format(validation.quantity.max, { count: productStock.balance })
          ),
        asset_product_id: yup.number().required(validation.assetProduct.required).positive(),
        cost_center_id: multiCostCenters
          ? yup
              .number()
              .typeError(validation.costCenter.required)
              .required(validation.costCenter.required)
          : yup.number().nullable(),
        conversion_date: yup.string().required(validation.conversionDate.required),
        remarks: yup.string().nullable(),
      }),
    [multiCostCenters, productStock.balance]
  );

  const { control, handleSubmit } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      quantity: '1',
      asset_product_id: null,
      cost_center_id: onlyCostCenterId,
      conversion_date: dayjs().toISOString(),
      remarks: '',
    },
  });
  const quantity = Number(useWatch({ control, name: 'quantity' })) || 0;

  // ---------- mutation ----------
  const convert = useMutation({
    mutationFn: storeStockApi.convertToAsset,
    onSuccess: (data) => {
      onClose();
      onSaved(data?.message ?? '');
      void queryClient.invalidateQueries({
        queryKey: storeStockKey(authOrganization?.organization.id),
      });
    },
    onError: (error) => setErrorMessage(getErrorMessage(error)),
  });

  const onSubmit = handleSubmit((values) =>
    convert.mutate({
      quantity: Number(values.quantity),
      asset_product_id: Number(values.asset_product_id),
      cost_center_id: values.cost_center_id == null ? null : Number(values.cost_center_id),
      conversion_date: values.conversion_date!,
      remarks: values.remarks,
      product_id: productStock.id,
      store_id: activeStore?.id,
      identifications: identifications.slice(0, Number(values.quantity)),
    })
  );

  const available =
    format(t.messages.availableUnits, {
      name: productStock.name,
      balance: productStock.balance,
      symbol: productStock.measurement_unit?.symbol ?? '',
    }) +
    (productStock.latest_rate
      ? format(t.messages.atAverageCost, { cost: fmt(productStock.latest_rate) })
      : '');

  return (
    <StoreFormDialog
      title={t.title}
      cancelLabel={t.buttons.cancel}
      submitLabel={t.buttons.convert}
      submitting={convert.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      onSubmit={onSubmit}
    >
      <View style={[styles.info, { backgroundColor: palette.paper, borderColor: palette.info }]}>
        <Text style={{ color: palette.textPrimary }}>{available}</Text>
      </View>

      <TextField
        control={control}
        name="quantity"
        label={t.labels.quantityToConvert}
        keyboardType="number-pad"
      />

      <Controller
        control={control}
        name="conversion_date"
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <DateTimeInput
            label={t.labels.conversionDate}
            value={value}
            onChange={onChange}
            error={error?.message}
          />
        )}
      />

      <SelectField
        control={control}
        name="asset_product_id"
        label={t.labels.receivingAssetProduct}
        options={assetProducts}
      />

      {multiCostCenters ? (
        <SelectField
          control={control}
          name="cost_center_id"
          label={t.labels.costCenter}
          options={costCenterOptions}
        />
      ) : null}

      {quantity > 0 && quantity <= MAX_IDENTIFICATION_FIELDS ? (
        <>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            {t.labels.identificationSerialNumbers}
          </Text>
          {Array.from({ length: quantity }).map((_, index) => (
            <TextInput
              key={index}
              mode="outlined"
              dense
              label={format(t.labels.unitN, { n: index + 1 })}
              value={identifications[index] || ''}
              outlineColor={palette.divider}
              style={[styles.unit, { backgroundColor: palette.paper }]}
              onChangeText={(text) =>
                setIdentifications((current) => {
                  const next = [...current];
                  next[index] = text;
                  return next;
                })
              }
            />
          ))}
        </>
      ) : null}

      <TextField
        control={control}
        name="remarks"
        label={t.labels.remarks}
        multiline
        numberOfLines={2}
      />
    </StoreFormDialog>
  );
}

const styles = StyleSheet.create({
  info: { borderLeftWidth: 4, borderRadius: 8, padding: 12, marginBottom: 8 },
  subtitle: { fontFamily: fonts.semiBold, fontSize: 13, marginTop: 4 },
  unit: { marginBottom: 6 },
});
