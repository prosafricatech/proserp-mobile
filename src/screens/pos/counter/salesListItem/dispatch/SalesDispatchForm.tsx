import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { FormProvider, useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, ProgressBar, Text, TextInput } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../../api/client';
import type { UserOutlet } from '../../../../../api/modules/pos/counter/types';
import {
  posDeliveryNotesApi,
  type DeliveryAddressSuggestions,
  type DeliveryNoteDetails,
  type DispatchableSaleItem,
  type DispatchPayload,
} from '../../../../../api/modules/pos/sales/deliveryNotes/services';
import { posSalesApi } from '../../../../../api/modules/pos/sales/services';
import type { SalesOrder } from '../../../../../api/modules/pos/sales/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import { applyServerErrors } from '../../../../../auth/serverErrors';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import { SelectInput, type SelectOption } from '../../../../../components/form/SelectField';
import TextField from '../../../../../components/form/TextField';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';
import FreeSoloField from '../../../../procurement/products/FreeSoloField';
import { useStoreOptions } from '../../../../procurement/shared/useProcurementOptions';
import { deliveryKeys, useInvalidateDispatches } from './deliveryQueries';
import type { DispatchFormValues } from './dispatchFormTypes';
import { dispatchStoreOptions } from './dispatchStores';
import SalesDispatchItemForm from './SalesDispatchItemForm';
import SalesEditDispatchItemForm from './SalesEditDispatchItemForm';
import { useDispatchBalances, type RowBalance } from './useDispatchBalances';

const t = dictionary.pos.forms.counter.dispatch;
const v = t.validation;
const x = dictionary.posExtra.deliveries;

// Web validationSchema, test for test.
const dispatchSchema = yup.object({
  dispatch_date: yup.string().required(v.dispatchDateRequired).typeError(v.deliveryDateRequired),
  dispatch_from: yup.string().required(v.dispatchFromRequired).typeError(v.dispatchFromRequired),
  destination: yup
    .string()
    .required(v.dispatchDestinationRequired)
    .typeError(v.destinationRequired),
  items: yup.array().of(
    yup.object({
      quantity: yup
        .number()
        .required(v.quantityRequired)
        .typeError(v.quantityRequired)
        .test('maxQuantity', v.quantityExceedsBalance, function (value) {
          const quantity = Number(value);
          const availableBalance = this.parent.available_balance;
          const currentBalance = this.parent.current_balance;
          // WEB-QUIRK: compares the balances as they are held (a new dispatch keeps the
          // backend's raw figures), exactly like web.
          return !(availableBalance <= currentBalance && quantity > availableBalance);
        })
        .test('maxQuantityyy', function (value) {
          const quantity = Number(value);
          const availableBalance = parseFloat(String(this.parent.available_balance || 0));
          const currentBalance = parseFloat(String(this.parent.current_balance || 0));
          if (availableBalance > currentBalance && quantity > currentBalance) {
            return this.createError({
              message: format(v.negativeBalance, { balance: currentBalance.toLocaleString() }),
            });
          }
          return true;
        })
        .test('OverQuantityRequired', v.quantityExceedsRequired, function (value) {
          return !(Number(value) > this.parent.undispatched_quantity);
        }),
      store_id: yup.number().when('quantity', {
        is: (quantity: number) => quantity > 0,
        then: (schema) => schema.required(v.storeRequired).typeError(v.storeRequired),
        otherwise: (schema) => schema.nullable(),
      }),
    })
  ),
});

type ResolverContext = { balances: RowBalance[] };

const yupDispatchResolver = yupResolver(dispatchSchema) as unknown as Resolver<DispatchFormValues>;

// Web keeps every row's available / current balance in the form values. Mobile derives them
// (useDispatchBalances) and hands them to the validation through the form context.
const dispatchResolver: Resolver<DispatchFormValues, ResolverContext> = (
  values,
  context,
  options
) =>
  yupDispatchResolver(
    {
      ...values,
      items: values.items.map((item, index) => ({
        ...item,
        available_balance: context?.balances[index]?.available_balance ?? 0,
        current_balance: context?.balances[index]?.current_balance ?? 0,
      })),
    },
    undefined,
    options
  );

// Web defaultValues: the delivery note's items when editing, otherwise the sale items still
// to dispatch with their whole undispatched quantity.
function initialValuesOf(
  sale: SalesOrder | null | undefined,
  deliveryData: DeliveryNoteDetails | null | undefined
): DispatchFormValues {
  const saleItems = (sale?.sale_items ?? []) as DispatchableSaleItem[];
  return {
    sale_id: deliveryData ? deliveryData.sale_id : sale?.id || 0,
    id: deliveryData?.id,
    dispatch_from: deliveryData?.dispatch_from || '',
    destination: sale?.stakeholder?.address || deliveryData?.destination || '',
    vehicle_information: deliveryData?.vehicle_information || '',
    driver_information: deliveryData?.driver_information || '',
    remarks: deliveryData?.remarks || '',
    dispatch_date: (deliveryData ? dayjs(deliveryData.dispatch_date) : dayjs()).toISOString(),
    items: deliveryData
      ? deliveryData.items.map((item) => ({
          sale_item_id: item.sale_item.id,
          product_id: item.product.id,
          product: {
            id: item.product.id,
            name: item.product.name,
            measurement_unit: item.product.measurement_unit,
            vat_exempted: item.product.vat_exempted,
          },
          measurement_unit_id: item.measurement_unit_id,
          measurement_unit: item.measurement_unit,
          undispatched_quantity: item.sale_item.undispatched_quantity + item.quantity,
          quantity: item.quantity,
          store_id: item.store.id,
          store: item.store,
        }))
      : // Deliberate deviation: web builds the values from items with an undispatched quantity
        // above 0 but draws a row for every item whose undispatched quantity is not 0, so an
        // over-dispatched item shifts the rows off their values. Mobile keeps each row with
        // its own item (an over-dispatched row can never pass validation with quantity > 0).
        saleItems
          .filter((item) => item.undispatched_quantity !== 0)
          .map((item) => ({
            sale_item_id: item.id,
            product_id: item.product_id,
            product: {
              id: item.product_id,
              name: item.product?.name || '',
              measurement_unit: item.measurement_unit,
              vat_exempted: item.vat_exempted,
            },
            measurement_unit_id: item.measurement_unit_id,
            measurement_unit: item.measurement_unit,
            undispatched_quantity: item.undispatched_quantity,
            quantity: item.undispatched_quantity,
            rate: item.rate,
            store_id: null,
            vat_exempted: item.vat_exempted,
          })),
  };
}

const ADDRESS_FIELDS = [
  'dispatch_date',
  'dispatch_from',
  'destination',
  'vehicle_information',
  'driver_information',
  'remarks',
] as const;

type Props = {
  // New dispatch: the sale as GET /pos/sale/{id} returns it.
  sale?: SalesOrder | null;
  // Edit: the delivery note as GET /pos/delivery-note/{id} returns it.
  deliveryData?: DeliveryNoteDetails | null;
  outlet: UserOutlet | null;
  onClose: () => void;
  // Shown by the caller once the dialog has closed (web success snackbar).
  onNotice: (message: string) => void;
};

// Port of live-repo pos/counter/salesListItem/dispatch/SalesDispatchForm.tsx: dispatch a sale
// (POST /pos/delivery-note) or edit one of its delivery notes (PUT /pos/delivery-note/{id}).
export default function SalesDispatchForm({
  sale = null,
  deliveryData = null,
  outlet,
  onClose,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const invalidateDispatches = useInvalidateDispatches();
  const editing = !!deliveryData;

  const [initialValues] = useState(() => initialValuesOf(sale, deliveryData));
  const [notice, setNotice] = useState<string>();

  // ---------- balances (web retrieveBalances, derived per row) ----------
  const [dispatchDate, setDispatchDate] = useState(initialValues.dispatch_date);
  const [headerStoreId, setHeaderStoreId] = useState('');
  const [rowStores, setRowStores] = useState<(number | null)[]>(() =>
    initialValues.items.map((item) => item.store_id)
  );
  // Edit form only: the row quantity at the time each balance was asked for.
  const [fetchQuantities, setFetchQuantities] = useState<number[]>(() =>
    initialValues.items.map((item) => item.quantity)
  );
  const balances = useDispatchBalances({
    editing,
    rows: initialValues.items.map((item, index) => ({
      productId: item.product_id,
      storeId: rowStores[index],
      measurementUnitId: Number(item.measurement_unit_id),
      fetchQuantity: fetchQuantities[index],
    })),
    asAt: dispatchDate,
    outlet,
  });

  // ---------- form ----------
  const methods = useForm<DispatchFormValues, ResolverContext>({
    resolver: dispatchResolver,
    context: { balances },
    defaultValues: initialValues,
    mode: 'onChange',
  });
  const {
    control,
    getValues,
    setValue,
    setError,
    handleSubmit,
    formState: { errors },
  } = methods;
  const items = useWatch({ control, name: 'items' });

  // ---------- options ----------
  // Web ['address'] → posServices.getAddresses: earlier sources, destinations, vehicles, drivers.
  const addressesQuery = useQuery({
    queryKey: deliveryKeys.addresses(organization?.id),
    queryFn: async () => (await posSalesApi.addresses()) as DeliveryAddressSuggestions,
  });
  const suggestions = addressesQuery.data;

  // Web StoreSelector only falls back to every store when the outlet proposes none.
  const storesQuery = useStoreOptions(!outlet?.stores);
  const allStores = storesQuery.data;
  const headerStoreOptions: SelectOption[] = dispatchStoreOptions(
    outlet?.stores,
    allStores,
    authOrganization?.stores || []
  );
  // WEB-QUIRK: the rows of a new dispatch pass the user's stores without web's `|| []`
  // fallback, so they list every outlet store when the organization sends no user stores.
  const rowStoreOptions = editing
    ? headerStoreOptions
    : dispatchStoreOptions(outlet?.stores, allStores, authOrganization?.stores);

  // ---------- mutation ----------
  const saveDispatch = useMutation({
    mutationFn: (payload: DispatchPayload) =>
      deliveryData?.id
        ? posDeliveryNotesApi.update({ ...payload, id: deliveryData.id })
        : posDeliveryNotesApi.dispatch(payload),
    onSuccess: (data) => {
      onClose();
      onNotice(data?.message || (editing ? x.dispatches.updated : x.dispatches.dispatched));
      invalidateDispatches(initialValues.sale_id, deliveryData?.id);
    },
    onError: (error) => {
      applyServerErrors(error, setError, ADDRESS_FIELDS);
      setNotice(getErrorMessage(error, x.common.failed));
    },
  });

  // ---------- handlers ----------
  const quantityNow = (index: number) =>
    parseFloat(String(getValues(`items.${index}.quantity`) || 0));

  const handleDateChange = (value: string | null) => {
    setDispatchDate(value ?? '');
    setValue('dispatch_date', value ?? '', { shouldValidate: true, shouldDirty: true });
  };

  // Web header StoreSelector: every row takes the store and asks for its balance again.
  const handleHeaderStoreChange = (option: SelectOption) => {
    const storeId = Number(option.value);
    setHeaderStoreId(option.value);
    setRowStores(initialValues.items.map(() => storeId));
    if (editing) setFetchQuantities(initialValues.items.map((_, index) => quantityNow(index)));
    initialValues.items.forEach((_, index) =>
      setValue(`items.${index}.store_id`, storeId, { shouldValidate: true, shouldDirty: true })
    );
  };

  const handleRowStoreChange = (index: number, storeId: number) => {
    setRowStores((current) => current.map((value, row) => (row === index ? storeId : value)));
    if (editing) {
      const quantity = quantityNow(index);
      setFetchQuantities((current) =>
        current.map((value, row) => (row === index ? quantity : value))
      );
    }
    setValue(`items.${index}.store_id`, storeId, { shouldValidate: true, shouldDirty: true });
  };

  // Web validateItems: only rows with a quantity above 0 are sent, with their balances.
  const onSubmit = handleSubmit((data) => {
    saveDispatch.mutate({
      ...data,
      items: data.items
        .map((item, index) => ({
          ...item,
          available_balance: balances[index]?.available_balance ?? 0,
          current_balance: balances[index]?.current_balance ?? 0,
        }))
        .filter((item) => item.quantity > 0),
    });
  });

  // ---------- render ----------
  const title = deliveryData
    ? format(t.title.edit, { deliveryNo: deliveryData.deliveryNo })
    : format(t.title.new, { saleNo: sale?.saleNo ?? '' });

  const minDate = checkOrganizationPermission(PERMISSIONS.SALES_DISPATCH_BACKDATE)
    ? organization?.recording_start_date
    : dayjs().startOf('day').toISOString();
  const maxDate = checkOrganizationPermission(PERMISSIONS.SALES_DISPATCH_POSTDATE)
    ? dayjs().add(10, 'year').endOf('year').toISOString()
    : dayjs().endOf('day').toISOString();

  return (
    <FullScreenDialog
      title={title}
      closeLabel={t.buttons.cancel}
      onDismiss={onClose}
      dismissable={!saveDispatch.isPending}
      loading={addressesQuery.isLoading}
      notice={notice}
      onNoticeDismiss={() => setNotice(undefined)}
      footer={
        // Web shows only a progress bar until the address suggestions arrive.
        addressesQuery.isLoading ? undefined : (
          <>
            <Button onPress={onClose} disabled={saveDispatch.isPending}>
              {t.buttons.cancel}
            </Button>
            <Button
              mode="contained"
              loading={saveDispatch.isPending}
              disabled={saveDispatch.isPending || items.every((item) => item.quantity <= 0)}
              onPress={() => void onSubmit()}
            >
              {t.buttons.dispatch}
            </Button>
          </>
        )
      }
    >
      <FormProvider {...methods}>
        {editing ? (
          // Web: the dispatch date of a delivery note cannot be changed.
          <View>
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              {t.labels.dispatchDate}
            </Text>
            <TextInput
              mode="outlined"
              value={readableDate(dispatchDate)}
              editable={false}
              accessibilityLabel={t.labels.dispatchDate}
              outlineStyle={styles.outline}
              outlineColor={palette.divider}
              textColor={palette.textPrimary}
              style={{ backgroundColor: palette.background }}
              left={<TextInput.Icon icon="calendar-clock" color={palette.textSecondary} />}
            />
          </View>
        ) : (
          <DateTimeInput
            label={t.labels.dispatchDate}
            value={dispatchDate || null}
            minDate={minDate}
            maxDate={maxDate}
            error={errors.dispatch_date?.message}
            onChange={handleDateChange}
          />
        )}

        <FreeSoloField
          control={control}
          name="dispatch_from"
          label={t.labels.dispatchFrom}
          options={suggestions?.sources ?? []}
        />
        <FreeSoloField
          control={control}
          name="destination"
          label={t.labels.destination}
          options={suggestions?.destinations ?? []}
        />
        <FreeSoloField
          control={control}
          name="vehicle_information"
          label={t.labels.vehicleInformation}
          options={suggestions?.vehicles ?? []}
        />
        <FreeSoloField
          control={control}
          name="driver_information"
          label={t.labels.driverInformation}
          options={suggestions?.drivers ?? []}
        />
        <TextField
          control={control}
          name="remarks"
          label={t.labels.remarks}
          multiline
          numberOfLines={2}
        />

        <View>
          {storesQuery.isLoading ? (
            <ProgressBar indeterminate color={palette.primary} />
          ) : (
            <SelectInput
              label={x.dispatchForm.store}
              icon="store-outline"
              options={headerStoreOptions}
              value={headerStoreId}
              onChange={handleHeaderStoreChange}
            />
          )}
        </View>

        {deliveryData ? (
          <SalesEditDispatchItemForm
            deliveryItems={deliveryData.items}
            storeOptions={rowStoreOptions}
            balances={balances}
            onStoreChange={handleRowStoreChange}
          />
        ) : (
          <SalesDispatchItemForm
            storeOptions={rowStoreOptions}
            balances={balances}
            onStoreChange={handleRowStoreChange}
          />
        )}
      </FormProvider>
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
});
