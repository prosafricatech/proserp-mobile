import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useRef, useState } from 'react';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import {
  Appbar,
  Button,
  Dialog,
  IconButton,
  Modal,
  Portal,
  ProgressBar,
  Snackbar,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../api/client';
import {
  inventoryConsumptionsApi,
  type ConsumptionCostCenter,
  type ConsumptionLine,
  type ConsumptionPayload,
  type InventoryConsumptionDetail,
} from '../../../../api/modules/procurement/inventoryConsumptions/services';
import type { ProductOption } from '../../../../api/modules/processApproval/requisitions/services';
import type { Store } from '../../../../api/modules/procurement/stores/types';
import { useAuth } from '../../../../auth/AuthProvider';
import { applyServerErrors } from '../../../../auth/serverErrors';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import {
  indentedStoreOptions,
  storeTreeOptions,
  type StoreTreeNode,
} from '../../../../components/form/storeTree';
import TextField from '../../../../components/form/TextField';
import { MODULES } from '../../../../constants/modules';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import ClearableSelect from '../../reports/shared/ClearableSelect';
import { useUserCostCenters } from '../../reports/shared/reportOptions';
import { useProductOptions, useStoreOptions } from '../../shared/useProcurementOptions';
import ConsumptionableSelector from '../ConsumptionableSelector';
import { useConsumptionKeys, useInvalidateConsumptions } from '../consumptionShared';
import InventoryConsumptionItemForm, {
  type ConsumptionItemFormHandle,
} from './InventoryConsumptionItemForm';
import InventoryConsumptionItemRow from './InventoryConsumptionItemRow';

// Port of live-repo inventoryConsumptions/form/InventoryConsumptionForm.jsx: the new / edit
// consumption dialog with its item lines.

const f = dictionary.procurement.forms.inventoryConsumptions.form;
const t = dictionary.procurementExtra.consumptionsReports.consumptions;
const v = f.errors.validation;
const costCenterTypes = dictionary.dashboard.costCenterTypes;

const ADD_FORM = 'add';

type Props = {
  // The consumption being edited (GET /inventory-consumptions/{id}); absent for a new one.
  consumption?: InventoryConsumptionDetail | null;
  // Opened from a store profile tab: only that store can be picked.
  consumptionTab?: boolean;
  // The store profile's store (web useStoreProfile().activeStore).
  activeStore?: Store | null;
  onClose: () => void;
  // The backend's success message, for the screen notice.
  onSaved: (message: string) => void;
};

type MainValues = {
  consumption_date: string;
  store_id: number | '' | null;
  narration: string;
  cost_center: ConsumptionCostCenter | null | false;
  // Kept as text: web's yup schema casts it to a string before it is sent.
  cost_center_id: string;
  consumptionable_type: string | null;
  consumptionable_id?: number | null;
};

const schema = yup.object({
  consumption_date: yup.string().required(v.consumptionDate.required),
  narration: yup.string().required(v.narration.required),
  cost_center_id: yup.string().required(v.costCenter.required).typeError(v.costCenter.required),
});

// Web CostCenterSelector order: unlinked cost centers first, Projects (the most numerous) last.
const GROUP_ORDER: Record<string, number> = {
  '': 0,
  'Work Center': 1,
  'Sales Outlet': 2,
  'Fuel Station': 3,
  Project: 4,
};
const groupRank = (type?: string | null) =>
  type !== null && type !== undefined && type in GROUP_ORDER ? GROUP_ORDER[type] : 6;
const groupLabel = (type?: string | null) => {
  if (!type || type === 'Unassigned') return costCenterTypes.unspecified;
  const labels: Record<string, string> = {
    'Work Center': costCenterTypes.workCenter,
    'Sales Outlet': costCenterTypes.salesOutlet,
    'Fuel Station': costCenterTypes.fuelStation,
    Project: costCenterTypes.project,
  };
  return labels[type] ?? type;
};

export default function InventoryConsumptionForm(props: Props) {
  const { palette } = useAppTheme();
  // Web waits for the store options (StoreSelector) and the product options provider.
  const storesQuery = useStoreOptions();
  const productsQuery = useProductOptions();
  const ready = !storesQuery.isPending && !productsQuery.isPending;
  const title = props.consumption
    ? format(f.titles.edit, { consumptionNo: props.consumption.consumptionNo })
    : f.titles.new;

  return (
    <Portal>
      <Modal
        visible
        dismissable={false}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={title} titleStyle={styles.title} />
          </Appbar.Header>
          {ready ? (
            <ConsumptionFormBody
              {...props}
              stores={(storesQuery.data ?? []) as StoreTreeNode[]}
              products={productsQuery.data ?? []}
            />
          ) : (
            <>
              <ProgressBar indeterminate color={palette.primary} />
              <View style={styles.flex} />
              <View style={[styles.footer, { borderColor: palette.divider }]}>
                <Button mode="outlined" onPress={props.onClose}>
                  {f.buttons.cancel}
                </Button>
              </View>
            </>
          )}
        </SafeAreaView>
      </Modal>
    </Portal>
  );
}

function ConsumptionFormBody({
  consumption = null,
  consumptionTab = false,
  activeStore = null,
  stores,
  products,
  onClose,
  onSaved,
}: Props & { stores: StoreTreeNode[]; products: ProductOption[] }) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser, checkOrganizationPermission, organizationHasSubscribed } =
    useAuth();
  const userCostCenters = useUserCostCenters();
  const keys = useConsumptionKeys();
  const invalidateConsumptions = useInvalidateConsumptions();
  const manufacturing = organizationHasSubscribed(MODULES.MANUFACTURING_AND_PROCESSING);

  // ---------- Items ----------
  const [items, setItems] = useState<ConsumptionLine[]>(() =>
    consumption
      ? consumption.items.map((item, index) => ({
          ...item,
          ledger: consumption.journals?.[index]?.debit_ledger || null,
          ledger_id: consumption.journals?.[index]?.debit_ledger_id,
        }))
      : []
  );
  // Bumped to clear the "Add" form (web setClearFormKey).
  const [clearFormKey, setClearFormKey] = useState(0);
  const [itemsError, setItemsError] = useState('');
  const [showWarning, setShowWarning] = useState(false);
  const [notice, setNotice] = useState('');
  // The open item forms: the "Add" form and any row editors.
  const itemForms = useRef(new Map<string, ConsumptionItemFormHandle>());
  const setItemForm = (key: string, handle: ConsumptionItemFormHandle | null) => {
    if (handle) itemForms.current.set(key, handle);
    else itemForms.current.delete(key);
  };

  // While "Add and Submit" runs, every line change is also recorded here, because the
  // consumption is saved in the same press, before React re-renders with the new list.
  const pendingItems = useRef<ConsumptionLine[] | null>(null);
  const updateItems = (update: (current: ConsumptionLine[]) => ConsumptionLine[]) => {
    if (pendingItems.current) pendingItems.current = update(pendingItems.current);
    setItems(update);
  };

  const saveLine = (line: ConsumptionLine, index: number) => {
    if (index > -1) {
      updateItems((current) =>
        current.map((existing, position) => (position === index ? line : existing))
      );
    } else {
      updateItems((current) => [...current, line]);
    }
    // WEB-QUIRK: saving a row editor also clears the "Add" form.
    setClearFormKey((key) => key + 1);
  };
  const removeLine = (index: number) =>
    updateItems((current) => current.filter((_, position) => position !== index));

  // ---------- Form ----------
  const singleCostCenter = userCostCenters.length === 1 ? userCostCenters[0] : null;
  const [defaultValues] = useState<MainValues>(() => ({
    consumption_date: (consumption ? dayjs(consumption.consumption_date) : dayjs()).toISOString(),
    // WEB-QUIRK: with a single main store, web sets it as the store even when editing a
    // consumption of a sub-store (the picker still shows the consumption's store).
    store_id:
      stores.length === 1 ? stores[0].id : consumption ? (consumption.store_id ?? null) : null,
    narration: consumption?.narration ?? '',
    cost_center:
      consumption?.cost_center || ((singleCostCenter ?? false) as ConsumptionCostCenter | false),
    cost_center_id: consumption
      ? String(consumption.cost_center.id)
      : singleCostCenter
        ? String(singleCostCenter.id)
        : '',
    consumptionable_type:
      consumption?.cost_center.type === 'Work Center' && !!consumption?.consumption_type
        ? 'production_batch'
        : null,
    consumptionable_id: consumption?.consumptionable_id,
  }));

  const { control, handleSubmit, setValue, setError } = useForm<MainValues>({
    defaultValues,
    resolver: yupResolver(schema) as unknown as Resolver<MainValues>,
  });
  const consumptionDate = useWatch({ control, name: 'consumption_date' });
  const storeId = useWatch({ control, name: 'store_id' });
  const costCenterId = useWatch({ control, name: 'cost_center_id' });
  const costCenter = useWatch({ control, name: 'cost_center' });
  const consumptionableType = useWatch({ control, name: 'consumptionable_type' });
  const consumptionableId = useWatch({ control, name: 'consumptionable_id' });
  const isWorkCenter = !!costCenter && costCenter.type === 'Work Center';

  // ---------- Date limits ----------
  const minDate = checkOrganizationPermission(PERMISSIONS.INVENTORY_CONSUMPTIONS_BACKDATE)
    ? dayjs(authOrganization?.organization.recording_start_date).toISOString()
    : dayjs().startOf('day').toISOString();
  const maxDate = checkOrganizationPermission(PERMISSIONS.INVENTORY_CONSUMPTIONS_POSTDATE)
    ? dayjs().add(10, 'year').endOf('year').toISOString()
    : dayjs().endOf('day').toISOString();

  // ---------- Store ----------
  // Web StoreSelector proposedOptions: the tab's store, else the user's stores (all store
  // options when the user has none listed), each with its sub-stores.
  const userStores = authUser?.user?.stores as StoreTreeNode[] | null | undefined;
  const proposedStores = consumptionTab ? (activeStore ? [activeStore] : []) : userStores;
  const [storeShown, setStoreShown] = useState<number | null>(
    () => consumption?.store?.id ?? (stores.length === 1 ? stores[0].id : null)
  );
  const storeOptions = indentedStoreOptions(
    storeTreeOptions(proposedStores ?? stores, { dropMissingIds: true, skipDroppedSubtrees: true }),
    '  '
  );
  // Web's picker shows its default store even when it is not one of the options.
  if (storeShown && !storeOptions.some((option) => option.value === String(storeShown))) {
    const shown = [consumption?.store, stores[0]].find((store) => store?.id === storeShown);
    if (shown) storeOptions.push({ value: String(shown.id), label: shown.name ?? '' });
  }

  // ---------- Cost center ----------
  const costCenterChoices = [...userCostCenters].sort(
    (a, b) => groupRank(a.type) - groupRank(b.type)
  );
  if (
    consumption?.cost_center &&
    !costCenterChoices.some((choice) => String(choice.id) === String(consumption.cost_center.id))
  ) {
    costCenterChoices.push(consumption.cost_center as (typeof costCenterChoices)[number]);
  }
  const costCenterOptions = costCenterChoices.map((choice) => ({
    value: String(choice.id),
    label: choice.name,
    description: groupLabel(choice.type),
  }));

  // ---------- Production batches (web retrieveProductionBatches) ----------
  const batchFilters = {
    cost_center_id: costCenter ? costCenter.id : 0,
    status: 'on progress',
    started_before: consumptionDate,
  };
  const batchesQuery = useQuery({
    queryKey: keys.productionBatches(batchFilters),
    queryFn: () => inventoryConsumptionsApi.productionBatches(batchFilters),
    enabled: manufacturing && isWorkCenter,
  });
  const batchOptions = (batchesQuery.data ?? []).map((batch) => ({
    value: String(batch.id),
    label: batch.batchNo,
  }));

  // ---------- Save ----------
  const saveMutation = useMutation({
    mutationFn: (payload: ConsumptionPayload) =>
      consumption?.id
        ? inventoryConsumptionsApi.update(consumption.id, payload)
        : inventoryConsumptionsApi.create(payload),
    onSuccess: (data) => {
      invalidateConsumptions();
      onSaved(data?.message || t.saved);
      onClose();
    },
    onError: (error) => {
      applyServerErrors(error, setError, [
        'consumption_date',
        'store_id',
        'cost_center_id',
        'narration',
      ]);
      setNotice(getErrorMessage(error, t.somethingWentWrong));
    },
  });

  // Web submits every form value, the items with their product and unit ids.
  const submitMain = (lines: ConsumptionLine[]) =>
    void handleSubmit((values) =>
      saveMutation.mutate({
        available_balance: 0,
        id: consumption?.id,
        store_id: values.store_id,
        narration: values.narration,
        consumption_date: values.consumption_date,
        consumptionable_id: values.consumptionable_id,
        consumptionable_type: values.consumptionable_type,
        cost_center: values.cost_center,
        cost_center_id: values.cost_center_id,
        items: lines.map((line) => ({
          ...line,
          product_id: line.product.id,
          measurement_unit_id: line.measurement_unit_id || line.measurement_unit?.id,
        })),
      })
    )();

  const onSubmit = () => {
    if (items.length === 0) {
      setItemsError(v.items.min);
      return;
    }
    const hasUnsavedItem = [...itemForms.current.values()].some((form) => form.isDirty());
    if (hasUnsavedItem) {
      setShowWarning(true);
      return;
    }
    submitMain(items);
  };

  // Every open item form saves its line; a line added by the "Add" form submits the consumption.
  // Deviation (user decisions, 2026-12-23): web then submits the item list the form already held
  // (a stale closure), so the line just added is not sent, and an untouched "Add" form fails
  // with "required" errors. Mobile saves the forms that hold input and, when they are all
  // valid, sends the updated list.
  const addAndSubmit = async () => {
    // A second press while the first one runs does nothing.
    if (pendingItems.current) return;
    setShowWarning(false);
    pendingItems.current = items;
    // The "Add" form goes first: saving a row editor clears it (re-key).
    const forms = [...itemForms.current.entries()]
      .sort(([a], [b]) => Number(b === ADD_FORM) - Number(a === ADD_FORM))
      .map(([, form]) => form)
      .filter((form) => form.isDirty());
    // The first form with errors stops the run, so no later row save clears it (re-key) and
    // its errors stay on screen.
    let allSaved = true;
    let nextItems = items;
    try {
      for (const form of forms) {
        allSaved = await form.submit();
        if (!allSaved) break;
      }
      nextItems = pendingItems.current ?? items;
    } finally {
      pendingItems.current = null;
    }
    if (allSaved) submitMain(nextItems);
  };

  const submitWithoutAdd = () => {
    setShowWarning(false);
    setClearFormKey((key) => key + 1);
    submitMain(items);
  };

  const balanceContext = {
    storeId,
    costCenterId: costCenterId ? Number(costCenterId) : null,
    consumptionDate,
  };

  return (
    <>
      <KeyboardAwareScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        bottomOffset={24}
      >
        <Controller
          control={control}
          name="consumption_date"
          render={({ field, fieldState }) => (
            <DateTimeInput
              label={f.labels.consumptionDate}
              value={field.value}
              minDate={minDate}
              maxDate={maxDate}
              error={fieldState.error?.message}
              onChange={(value) => {
                setValue('consumption_date', value ?? '', {
                  shouldValidate: true,
                  shouldDirty: true,
                });
                // The batch list follows the date (it lists batches started before it).
                if (manufacturing) setValue('consumptionable_id', null);
              }}
            />
          )}
        />

        <Controller
          control={control}
          name="store_id"
          render={({ fieldState }) => (
            <ClearableSelect
              label={t.store}
              options={storeOptions}
              value={storeShown ? String(storeShown) : ''}
              error={fieldState.error?.message}
              onChange={(option) => {
                setStoreShown(option ? Number(option.value) : null);
                setValue('store_id', option ? Number(option.value) : '', {
                  shouldValidate: true,
                  shouldDirty: true,
                });
              }}
            />
          )}
        />

        <Controller
          control={control}
          name="cost_center_id"
          render={({ fieldState }) => (
            <ClearableSelect
              label={t.costCenter}
              options={costCenterOptions}
              value={costCenterId}
              error={fieldState.error?.message}
              onChange={(option) => {
                const picked = option
                  ? costCenterChoices.find((choice) => String(choice.id) === option.value)
                  : undefined;
                setValue('cost_center', (picked ?? null) as ConsumptionCostCenter | null);
                setValue('cost_center_id', picked ? String(picked.id) : '', {
                  shouldValidate: true,
                  shouldDirty: true,
                });
                // WEB-QUIRK: with Manufacturing, web keeps the picked type and batch when the
                // cost center changes (only the batch list is reloaded).
                if (!manufacturing) {
                  setValue('consumptionable_type', null);
                  setValue('consumptionable_id', null);
                }
              }}
            />
          )}
        />

        {manufacturing && isWorkCenter ? (
          <>
            <ConsumptionableSelector
              label={f.labels.usedIn}
              value={consumptionableType}
              onChange={(value) =>
                setValue('consumptionable_type', value, { shouldDirty: true, shouldValidate: true })
              }
            />
            {consumptionableType === 'production_batch' ? (
              batchesQuery.isFetching ? (
                <ProgressBar indeterminate color={palette.primary} style={styles.progress} />
              ) : (
                <ClearableSelect
                  label={f.labels.batchNo}
                  options={batchOptions}
                  value={consumptionableId ? String(consumptionableId) : ''}
                  onChange={(option) =>
                    setValue('consumptionable_id', option ? Number(option.value) : null)
                  }
                />
              )
            ) : null}
          </>
        ) : null}

        <View style={styles.items}>
          <InventoryConsumptionItemForm
            key={clearFormKey}
            ref={(handle) => setItemForm(ADD_FORM, handle)}
            index={-1}
            items={items}
            products={products}
            balanceContext={balanceContext}
            onSave={saveLine}
          />
          {itemsError && items.length < 1 ? (
            <Text style={[styles.itemsError, { color: palette.error }]}>{itemsError}</Text>
          ) : null}
          {items.map((item, index) => (
            // Web keys the rows by position.
            <InventoryConsumptionItemRow
              key={index}
              item={item}
              index={index}
              items={items}
              products={products}
              balanceContext={balanceContext}
              onSave={saveLine}
              onRemove={removeLine}
              formRef={(handle) => setItemForm(`row-${index}`, handle)}
            />
          ))}
        </View>

        <TextField
          control={control}
          name="narration"
          label={f.labels.narration}
          multiline
          numberOfLines={2}
        />
      </KeyboardAwareScrollView>

      <View style={[styles.footer, { borderColor: palette.divider }]}>
        <Button mode="outlined" onPress={onClose}>
          {f.buttons.cancel}
        </Button>
        <Button
          mode="contained"
          loading={saveMutation.isPending}
          disabled={saveMutation.isPending}
          onPress={onSubmit}
        >
          {f.buttons.submit}
        </Button>
      </View>

      <Dialog visible={showWarning} onDismiss={() => setShowWarning(false)}>
        <View style={styles.warningTitle}>
          <Dialog.Title style={styles.flex}>{t.unsavedChanges}</Dialog.Title>
          <IconButton
            icon="close-circle-outline"
            iconColor={palette.primary}
            accessibilityLabel={dictionary.tooltips.close}
            onPress={() => setShowWarning(false)}
          />
        </View>
        <Dialog.Content>
          <Text>{f.messages.lastItemNotAdded}</Text>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={() => void addAndSubmit()}>{f.buttons.addAndSubmit}</Button>
          <Button textColor={palette.secondary} onPress={submitWithoutAdd}>
            {f.buttons.submitWithoutAdd}
          </Button>
        </Dialog.Actions>
      </Dialog>

      <Snackbar
        visible={!!notice}
        onDismiss={() => setNotice('')}
        duration={4000}
        style={{ backgroundColor: palette.error }}
      >
        {notice}
      </Snackbar>
    </>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  title: { fontFamily: fonts.semiBold },
  content: { padding: 16, gap: 8, paddingBottom: 32 },
  progress: { marginVertical: 16 },
  items: { marginTop: 4 },
  itemsError: { marginVertical: 8 },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
  warningTitle: { flexDirection: 'row', alignItems: 'center', paddingRight: 8 },
});
