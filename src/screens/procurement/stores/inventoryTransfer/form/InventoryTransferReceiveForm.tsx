import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Divider, HelperText, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../../api/client';
import {
  inventoryTransfersApi,
  type InventoryTransferDetails,
} from '../../../../../api/modules/procurement/inventoryTransfers/services';
import type { Store } from '../../../../../api/modules/procurement/stores/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import { applyServerErrors } from '../../../../../auth/serverErrors';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import SelectField from '../../../../../components/form/SelectField';
import { indentedStoreOptions, storeTreeOptions } from '../../../../../components/form/storeTree';
import TextField from '../../../../../components/form/TextField';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import StoreOpsDialog from '../shared/StoreOpsDialog';
import { inventoryTransferKeys, invalidateStoreStock } from '../shared/storeOpsQueries';

// Port of live-repo inventoryTransfer/form/InventoryTransferReceiveForm.jsx.

const t = dictionary.procurement.forms.stores.inventoryTransfer;
const x = dictionary.procurementExtra.storeOps;

type ReceiveValues = {
  date_received: string | null;
  store_id: string | null;
  remarks: string;
  items: { unreceived_quantity: number; quantity: string; inventory_transfer_item_id: number }[];
};

const SERVER_FIELDS = ['date_received', 'store_id', 'remarks'] as const;

type Props = {
  transfer: InventoryTransferDetails;
  // Passed in because this renders in a portal (outside the store profile provider).
  mainStore?: Store;
  onClose: () => void;
  onSaved: (message: string) => void;
};

export default function InventoryTransferReceiveForm({
  transfer,
  mainStore,
  onClose,
  onSaved,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const orgId = authOrganization?.organization.id;
  const v = t.errors.validation;

  const [dateReceived] = useState(() => dayjs().toISOString());
  const [errorMessage, setErrorMessage] = useState('');
  const pendingItems = transfer.items.filter((item) => item.unreceived_quantity !== 0);

  const schema = yup.object({
    date_received: yup.string().nullable().required(v.receiveDate.required),
    store_id: yup.string().nullable().required(v.destinationStore.required),
    remarks: yup.string().required(v.remarks.required),
    items: yup.array().of(
      yup.object({
        quantity: yup
          .number()
          .required(v.quantity.required)
          .typeError(v.quantity.required)
          .test(
            'maxQuantity',
            v.quantity.max,
            (value, context) => value <= context.parent.unreceived_quantity
          )
          .test('whole-unit', v.quantity.wholeUnit, (value, context) => {
            const transferItem = transfer.items.find(
              (item) => item.id === context.parent.inventory_transfer_item_id
            );
            return (
              transferItem?.measurement_unit?.allows_fractional !== false ||
              !value ||
              Number.isInteger(value)
            );
          }),
      })
    ),
  });

  const { control, handleSubmit, setError } = useForm<ReceiveValues>({
    resolver: yupResolver(schema) as unknown as Resolver<ReceiveValues>,
    defaultValues: {
      date_received: dateReceived,
      store_id: null,
      remarks: '',
      items: pendingItems.map((item) => ({
        unreceived_quantity: item.unreceived_quantity ?? 0,
        quantity: String(item.unreceived_quantity ?? ''),
        inventory_transfer_item_id: item.id,
      })),
    },
  });

  const storeOptions = indentedStoreOptions(
    storeTreeOptions(mainStore ? [mainStore] : [], { dedupe: false }),
    '  '
  );

  // ---- Mutation ----
  const receiveMutation = useMutation({
    mutationFn: inventoryTransfersApi.receive,
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: inventoryTransferKeys.all(orgId) });
      void invalidateStoreStock(queryClient, orgId);
      onSaved(data?.message ?? '');
      onClose();
    },
    onError: (error) => {
      applyServerErrors(error, setError, SERVER_FIELDS);
      setErrorMessage(getErrorMessage(error, x.common.somethingWentWrong));
    },
  });

  // Web sends only the lines with a quantity above zero.
  const onSubmit = handleSubmit((values) =>
    receiveMutation.mutate({
      id: transfer.id,
      date_received: values.date_received ?? '',
      store_id: Number(values.store_id),
      remarks: values.remarks,
      items: values.items
        .map((item) => ({
          unreceived_quantity: item.unreceived_quantity,
          quantity: Number(item.quantity),
          inventory_transfer_item_id: item.inventory_transfer_item_id,
        }))
        .filter((item) => item.quantity > 0),
    })
  );

  return (
    <StoreOpsDialog
      title={format(t.titles.receive, { transferNo: transfer.transferNo })}
      cancelLabel={t.buttons.cancel}
      onDismiss={onClose}
      submitting={receiveMutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      actions={[{ key: 'submit', label: t.buttons.submit, onPress: () => void onSubmit() }]}
    >
      <Controller
        control={control}
        name="date_received"
        render={({ field, fieldState }) => (
          <DateTimeInput
            label={t.labels.receiveDate}
            value={field.value}
            onChange={field.onChange}
            minDate={transfer.transfer_date}
            error={fieldState.error?.message}
          />
        )}
      />

      <SelectField
        control={control}
        name="store_id"
        label={t.labels.destinationStore}
        options={storeOptions}
      />

      <View style={styles.costCenter}>
        <Text style={[styles.bold, { color: palette.textPrimary }]}>
          {x.transfers.receiveForm.costCenter}
        </Text>
        <Text style={{ color: palette.textPrimary }}>{transfer.destination_cost_center?.name}</Text>
      </View>

      <Text style={[styles.tab, { color: palette.primary, borderColor: palette.primary }]}>
        {t.tabs.items}
      </Text>

      {pendingItems.map((item, index) => (
        <View key={item.id}>
          <View style={styles.itemRow}>
            <Text style={[styles.index, { color: palette.textSecondary }]}>{index + 1}.</Text>
            <View style={styles.itemBody}>
              <Text
                style={[styles.bold, { color: palette.textPrimary }]}
                accessibilityLabel={`${dictionary.tooltips.product}: ${item.product.name}`}
              >
                {item.product.name}
              </Text>
              <Text
                style={{ color: palette.textSecondary }}
                accessibilityLabel={`${dictionary.tooltips.quantity}: ${item.unreceived_quantity}`}
              >
                {item.unreceived_quantity} {item.measurement_unit?.symbol}
              </Text>
            </View>
          </View>
          <Controller
            control={control}
            name={`items.${index}.quantity`}
            render={({ field, fieldState }) => (
              <View>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  {t.labels.receive}
                </Text>
                <TextInput
                  mode="outlined"
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  keyboardType="decimal-pad"
                  error={!!fieldState.error}
                  accessibilityLabel={`${t.labels.receive}: ${item.product.name}`}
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
      ))}

      <TextField
        control={control}
        name="remarks"
        label={t.labels.remarks}
        multiline
        numberOfLines={2}
      />
    </StoreOpsDialog>
  );
}

const styles = StyleSheet.create({
  costCenter: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8 },
  bold: { fontFamily: fonts.bold },
  tab: {
    alignSelf: 'flex-start',
    fontFamily: fonts.semiBold,
    paddingVertical: 8,
    borderBottomWidth: 2,
    marginTop: 8,
    marginBottom: 4,
  },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingTop: 12 },
  index: { width: 28, fontFamily: fonts.semiBold },
  itemBody: { flex: 1, gap: 2 },
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6, marginTop: 8 },
  outline: { borderRadius: 10 },
});
