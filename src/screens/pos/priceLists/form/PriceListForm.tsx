import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useRef, useState } from 'react';
import { Controller, useForm, useWatch, type Path } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Checkbox, Dialog, Divider, IconButton, Portal, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import type { UserOutlet } from '../../../../api/modules/pos/counter/types';
import { priceListsApi } from '../../../../api/modules/pos/priceLists/services';
import type {
  PriceList,
  PriceListItem,
  PriceListPayload,
  PriceListSalesOutlet,
} from '../../../../api/modules/pos/priceLists/types';
import { useAuth } from '../../../../auth/AuthProvider';
import FormDialog from '../../../../components/common/FormDialog';
import { costCenterOptions } from '../../../../components/form/costCenterOptions';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import TextField from '../../../../components/form/TextField';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useStoreOptions } from '../../../procurement/shared/useProcurementOptions';
import OptionPicker from '../../../../components/form/OptionPicker';
import { OutletSelector } from '../../outlet/OutletSelector';
import { storePickerOptions, storeTreeOptions } from '../../../../components/form/storeTree';
import { invalidatePriceLists } from '../priceListQueries';
import type { FormItem, PriceListItemFormHandle } from './priceListFormItem';
import PriceListItemForm from './PriceListItemForm';
import PriceListItemRow from './PriceListItemRow';

const t = dictionary.pos.forms.priceLists;
const v = t.validation;
const x = dictionary.posExtra.masters;
const common = dictionary.masters.common;

const schema = yup.object({
  effective_date: yup.string().required(v.effectiveDateRequired),
  sales_outlets: yup
    .array()
    .min(1, v.outletMin)
    .of(yup.object().required(v.outletRequired).typeError(v.outletRequired))
    .typeError(v.outletMin),
  items: yup
    .array()
    .min(1, v.itemMin)
    .typeError(v.itemMin)
    .of(
      yup.object().shape({
        product_id: yup
          .number()
          .required(v.productRequired)
          .positive(v.productRequired)
          .typeError(v.productRequired),
        price: yup
          .number()
          .required(v.priceRequired)
          .positive(v.priceRequired)
          .typeError(v.priceRequired),
        bottom_cap: yup.number().positive(v.invalidBottomCap).typeError(v.invalidBottomCap),
      })
    ),
});

type FormValues = PriceListPayload;

type ArrayError = { message?: string; root?: { message?: string } } | undefined;
type RowErrors = Record<string, { message?: string } | undefined> | undefined;

// A list field's own error (min/required), kept by react-hook-form as message or root.message.
const listError = (error: unknown) =>
  (error as ArrayError)?.message ?? (error as ArrayError)?.root?.message;

// The first invalid item: web blocks the submit without saying why; mobile names the row.
function firstRowError(error: unknown) {
  if (!Array.isArray(error)) return undefined;
  for (let index = 0; index < error.length; index += 1) {
    const row = error[index] as RowErrors;
    const message = row && Object.values(row).find((field) => field?.message)?.message;
    if (message) return format(x.priceListForm.rowError, { number: index + 1, message });
  }
  return undefined;
}

type Props = {
  priceList?: PriceList | null;
  fuelPriceLists?: boolean;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo pos/priceLists/form/PriceListForm.tsx (new and edit price list).
export default function PriceListForm({
  priceList = null,
  fuelPriceLists,
  onClose,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();

  const [items, setItems] = useState<FormItem[]>(() =>
    (priceList?.items ?? []).map((item, index) => ({
      ...item,
      uid: `saved-${item.id ?? index}`,
    }))
  );
  const [applicableOutlets, setApplicableOutlets] = useState<UserOutlet[]>(
    () => (priceList?.items[0]?.sales_outlets ?? []) as unknown as UserOutlet[]
  );
  const [costInsights, setCostInsights] = useState(false);
  const [showWarning, setShowWarning] = useState(false);
  const [addFormKey, setAddFormKey] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const nextUid = useRef(0);
  // The open item forms ("Add Item" and rows being edited), keyed by form.
  const itemForms = useRef(new Map<string, PriceListItemFormHandle>());

  const {
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      effective_date: (priceList ? dayjs(priceList.effective_date) : dayjs()).toISOString(),
      id: priceList?.id,
      items: [],
      sales_outlets: priceList?.items[0]?.sales_outlets || [],
      narration: priceList?.narration || '',
    },
  });

  // For the average cost of the "Add Item" form.
  const costCenterId = useWatch({ control, name: 'cost_center_id' });
  const storeId = useWatch({ control, name: 'store_id' });

  // ---- Cost insights pickers (web StoreSelector allowSubStores + CostCenterSelector) ----
  const storesQuery = useStoreOptions(costInsights);
  const storeOptions = useMemo(
    () => storePickerOptions(storeTreeOptions(storesQuery.data ?? [])),
    [storesQuery.data]
  );
  const costCenters = authOrganization?.costCenters;
  const centerOptions = useMemo(() => costCenterOptions(costCenters ?? []), [costCenters]);

  // ---- Save (web addPriceList / updatePriceList) ----
  const saveMutation = useMutation({
    mutationFn: (payload: PriceListPayload) =>
      priceList
        ? priceListsApi.update({ ...payload, id: priceList.id })
        : priceListsApi.create(payload),
    onSuccess: (data) => {
      onClose();
      onNotice(data?.message || (priceList ? common.saved : common.created));
      invalidatePriceLists(queryClient, organizationId, priceList?.id);
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) =>
        setError(field as Path<FormValues>, { message })
      );
      setErrorMessage(getErrorMessage(error, common.failed));
    },
  });

  // Web keeps the form's items in step with the list through an effect; mobile writes them just
  // before validating. Every item applies to the chosen outlets.
  // WEB-QUIRK: "All Outlets" is sent as the outlet id "all".
  const submit = (list: PriceListItem[]) => {
    setValue(
      'items',
      list.map((item) => ({
        product_id: item?.product?.id ? item.product.id : item.product_id,
        sales_outlet_ids: applicableOutlets.map((outlet) => outlet.id),
        price: item.price,
        measurement_unit_id: item.measurement_unit_id,
        bottom_cap: item.bottom_cap,
      }))
    );
    void handleSubmit((values) => saveMutation.mutate(values))();
  };

  const onSubmit = () => {
    if (items.length === 0) {
      setError('items', { type: 'manual', message: v.itemMin });
      return;
    }
    if ([...itemForms.current.values()].some((form) => form.isDirty())) {
      setShowWarning(true);
      return;
    }
    submit(items);
  };

  // Web "Add and Submit": the open item forms add their items, then the price list is sent.
  // Deviation (user decision, 2026-12-23): web skips an invalid pending item and sends the price
  // list without it. Mobile saves the forms that hold input and sends the list only when they
  // are all valid; otherwise each form shows its errors.
  const addingAndSubmitting = useRef(false);
  const addAndSubmit = async () => {
    // A second press while the first one runs does nothing.
    if (addingAndSubmitting.current) return;
    addingAndSubmitting.current = true;
    setShowWarning(false);
    let next: PriceListItem[] = items;
    let allValid = true;
    for (const form of [...itemForms.current.values()].filter((open) => open.isDirty())) {
      const committed = await form.commit();
      if (!committed) {
        allValid = false;
        continue;
      }
      next =
        committed.index > -1
          ? next.map((item, position) => (position === committed.index ? committed.item : item))
          : [...next, committed.item];
    }
    addingAndSubmitting.current = false;
    if (allValid) submit(next);
  };

  const submitWithoutAdd = () => {
    submit(items);
    setShowWarning(false);
    setAddFormKey((key) => key + 1);
  };

  // ---- Items ----
  const addItem = (item: PriceListItem) => {
    const uid = `new-${nextUid.current}`;
    nextUid.current += 1;
    setItems((current) => [...current, { ...item, uid }]);
    // Web clears the "Add Item" form after adding.
    setAddFormKey((key) => key + 1);
  };
  const updateItem = (item: PriceListItem, index: number) =>
    setItems((current) =>
      current.map((existing, position) =>
        position === index ? { ...item, uid: existing.uid } : existing
      )
    );
  const removeItem = (index: number) =>
    setItems((current) => current.filter((_, position) => position !== index));
  const setItemForm = (key: string, handle: PriceListItemFormHandle | null) => {
    if (handle) itemForms.current.set(key, handle);
    else itemForms.current.delete(key);
  };

  const itemsError = items.length < 1 ? listError(errors.items) : undefined;
  const rowError = firstRowError(errors.items);

  return (
    <>
      <FormDialog
        title={priceList ? t.title.edit : t.title.new}
        cancelLabel={t.buttons.cancel}
        submitLabel={t.buttons.submit}
        submitting={saveMutation.isPending}
        errorMessage={errorMessage}
        onErrorDismiss={() => setErrorMessage('')}
        onDismiss={onClose}
        onSubmit={onSubmit}
      >
        <Controller
          control={control}
          name="effective_date"
          render={({ field, fieldState }) => (
            <DateTimeInput
              label={t.labels.effectiveDateTime}
              value={field.value || null}
              error={fieldState.error?.message}
              onChange={(value) =>
                setValue('effective_date', value ?? '', { shouldValidate: true, shouldDirty: true })
              }
            />
          )}
        />

        <OutletSelector
          multiple
          defaultValue={applicableOutlets}
          label={t.labels.applicableOutlets}
          error={listError(errors.sales_outlets)}
          onChange={(value) => {
            const outlets = Array.isArray(value) ? value : value ? [value] : [];
            setApplicableOutlets(outlets);
            setValue('sales_outlets', outlets as unknown as PriceListSalesOutlet[], {
              shouldDirty: true,
              shouldValidate: true,
            });
          }}
        />

        {!fuelPriceLists ? (
          <View>
            <Pressable
              style={styles.checkRow}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: costInsights }}
              onPress={() => setCostInsights((checked) => !checked)}
            >
              <Checkbox.Android
                status={costInsights ? 'checked' : 'unchecked'}
                onPress={() => setCostInsights((checked) => !checked)}
              />
              <Text style={{ color: palette.textPrimary }}>{t.labels.costInsights}</Text>
            </Pressable>
            {/* WEB-QUIRK: the chosen store and cost center stay in the submitted price list
                after Cost Insights is unticked. */}
            {costInsights ? (
              <>
                <Controller
                  control={control}
                  name="store_id"
                  render={({ field, fieldState }) => (
                    <OptionPicker
                      label={x.common.store}
                      options={storeOptions}
                      value={field.value ? [String(field.value)] : []}
                      clearable
                      loading={storesQuery.isPending}
                      error={fieldState.error?.message}
                      onChange={(values) =>
                        setValue('store_id', values[0] ? Number(values[0]) : null, {
                          shouldValidate: true,
                          shouldDirty: true,
                        })
                      }
                    />
                  )}
                />
                <Controller
                  control={control}
                  name="cost_center_id"
                  render={({ field, fieldState }) => (
                    <OptionPicker
                      label={t.labels.costCenter}
                      options={centerOptions}
                      value={field.value ? [String(field.value)] : []}
                      clearable
                      error={fieldState.error?.message}
                      onChange={(values) =>
                        setValue('cost_center_id', values[0] ? Number(values[0]) : null, {
                          shouldValidate: true,
                          shouldDirty: true,
                        })
                      }
                    />
                  )}
                />
              </>
            ) : null}
          </View>
        ) : null}

        <TextField
          control={control}
          name="narration"
          label={t.labels.narration}
          multiline
          numberOfLines={2}
        />

        <Divider style={styles.divider} />

        <PriceListItemForm
          key={addFormKey}
          ref={(handle) => setItemForm('add', handle)}
          items={items}
          fuelPriceLists={fuelPriceLists}
          costInsights={costInsights}
          costCenterId={Number(costCenterId) || null}
          storeId={Number(storeId) || null}
          onSave={addItem}
        />

        {itemsError ? (
          <Text style={[styles.alert, { color: palette.error, borderColor: palette.error }]}>
            {itemsError}
          </Text>
        ) : null}
        {rowError ? (
          <Text style={[styles.alert, { color: palette.error, borderColor: palette.error }]}>
            {rowError}
          </Text>
        ) : null}

        {items.map((item, index) => (
          <PriceListItemRow
            key={item.uid}
            item={item}
            index={index}
            items={items}
            fuelPriceLists={fuelPriceLists}
            onUpdate={updateItem}
            onRemove={removeItem}
            formRef={(handle) => setItemForm(`row-${item.uid}`, handle)}
          />
        ))}
      </FormDialog>

      {/* Web's "Unsaved Changes" dialog: an item form still holds a product or price. */}
      <Portal>
        <Dialog visible={showWarning} onDismiss={() => setShowWarning(false)}>
          <View style={styles.warningTitle}>
            <Text variant="titleLarge" style={styles.flex}>
              {t.dialog.unsavedChanges}
            </Text>
            <IconButton
              icon="close-circle-outline"
              iconColor={palette.primary}
              accessibilityLabel={dictionary.tooltips.close}
              onPress={() => setShowWarning(false)}
            />
          </View>
          <Dialog.Content>
            <Text>{t.dialog.lastItemNotAdded}</Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => void addAndSubmit()}>{t.buttons.addAndSubmit}</Button>
            <Button textColor={palette.secondary} onPress={submitWithoutAdd}>
              {t.buttons.submitWithoutAdd}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  checkRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  divider: { marginVertical: 8 },
  alert: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginVertical: 6,
    fontFamily: fonts.medium,
  },
  warningTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 24,
    paddingRight: 8,
    paddingTop: 16,
  },
});
