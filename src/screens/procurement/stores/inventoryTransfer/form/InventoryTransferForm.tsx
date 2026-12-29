import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useRef, useState } from 'react';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Checkbox, Dialog, IconButton, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage } from '../../../../../api/client';
import { costCentersApi } from '../../../../../api/modules/masters/costCenters/services';
import {
  inventoryTransfersApi,
  type InventoryTransferDetails,
  type InventoryTransferPayload,
  type InventoryTransferType,
} from '../../../../../api/modules/procurement/inventoryTransfers/services';
import type { Store } from '../../../../../api/modules/procurement/stores/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import { applyServerErrors } from '../../../../../auth/serverErrors';
import {
  costCenterOptions,
  type CostCenterLike,
} from '../../../../../components/form/costCenterOptions';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import SelectField, { type SelectOption } from '../../../../../components/form/SelectField';
import { indentedStoreOptions, storeTreeOptions } from '../../../../../components/form/storeTree';
import TextField from '../../../../../components/form/TextField';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { useLedgerOptions } from '../../../../accounts/ledgers/forms/useLedgerOptions';
import { useProductOptions, useStoreOptions } from '../../../shared/useProcurementOptions';
import StoreOpsDialog from '../shared/StoreOpsDialog';
import {
  allCostCentersKey,
  inventoryTransferKeys,
  invalidateStoreStock,
} from '../shared/storeOpsQueries';
import InventoryTransferItemForm, {
  type TransferItemFormHandle,
} from './InventoryTransferItemForm';
import InventoryTransferItemRow from './InventoryTransferItemRow';
import SuggestionField from './SuggestionField';
import type { TransferLine } from './transferLine';

// Port of live-repo inventoryTransfer/form/InventoryTransferForm.jsx (new and edit).

// Key of the "Add Item" form among the open item forms.
const ADD_FORM = 'add';

const t = dictionary.procurement.forms.stores.inventoryTransfer;
const x = dictionary.procurementExtra.storeOps;

const RECEIVABLE_LEDGER_GROUPS = ['Accounts Receivable', 'Accounts Payable'];

type TransferValues = {
  transfer_date: string | null;
  // The list's type when creating; the backend label ("External"…) when editing.
  type: string;
  vehicle_information: string;
  driver_information: string;
  source_cost_center_id: string | null;
  change_cost_center: 0 | 1;
  destination_cost_center_id: string | null;
  receivable_ledger_id: string | null;
  destination_store_id: string | null;
  narration: string;
};

const SERVER_FIELDS = [
  'transfer_date',
  'narration',
  'destination_store_id',
  'receivable_ledger_id',
  'source_cost_center_id',
  'destination_cost_center_id',
  'vehicle_information',
  'driver_information',
] as const;

type FormLine = TransferLine & { uid: string };

type Props = {
  // Store profile values, passed in because this renders in a portal (outside the provider).
  activeStore: Store;
  mainStore?: Store;
  // Create: the list's type. Web does not pass it when editing.
  type?: InventoryTransferType;
  transfer?: InventoryTransferDetails;
  onClose: () => void;
  onSaved: (message: string) => void;
};

const toId = (value: string | null | undefined) =>
  value === null || value === undefined || value === '' ? null : Number(value);

function storeOptions(stores: Store[], excludedId: number): SelectOption[] {
  return indentedStoreOptions(
    storeTreeOptions(stores, { dropMissingIds: true }).filter((store) => store.id !== excludedId),
    '  '
  );
}

export default function InventoryTransferForm({
  activeStore,
  mainStore,
  type,
  transfer,
  onClose,
  onSaved,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const queryClient = useQueryClient();
  const orgId = authOrganization?.organization.id;
  const v = t.errors.validation;

  // ---- Form state ----
  const [initialDate] = useState(() =>
    (transfer ? dayjs(transfer.transfer_date) : dayjs()).toISOString()
  );
  // Web keeps the store the form was opened from.
  const [sourceStoreId] = useState(activeStore.id);
  const [lines, setLines] = useState<FormLine[]>(() =>
    (transfer?.items ?? []).map((item) => ({ ...item, uid: `saved-${item.id}` }))
  );
  // WEB-QUIRK: the checkbox starts from `cost_center_change_transfer !== null` while the
  // value starts from its truthiness, so the two can disagree on a loaded transfer.
  const [changeCostCenterChecked, setChangeCostCenterChecked] = useState(
    transfer ? transfer.cost_center_change_transfer !== null : false
  );
  const [clearFormKey, setClearFormKey] = useState(0);
  const [itemsError, setItemsError] = useState('');
  const [showWarning, setShowWarning] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const itemForms = useRef(new Map<string, TransferItemFormHandle>());
  const nextUid = useRef(0);
  // While "Add and Submit" runs, every line change is also recorded here, because the transfer
  // is saved in the same press, before React re-renders with the new list.
  const pendingLines = useRef<FormLine[] | null>(null);

  const schema = yup.object({
    transfer_date: yup.string().nullable().required(v.transferDate.required),
    narration: yup.string().required(v.narration.required),
    destination_store_id: yup
      .string()
      .nullable()
      .when('type', {
        is: (formType: string) => formType === 'external' || formType === 'internal',
        then: (field) => field.required(v.destinationStore.required),
      }),
    receivable_ledger_id: yup
      .string()
      .nullable()
      .when(['type', 'change_cost_center'], {
        is: (formType: string, changeCostCenter: number) =>
          formType?.toLowerCase() === 'cost center change' || changeCostCenter === 1,
        then: (field) => field.required(v.ledger.required),
      }),
  });

  const { control, handleSubmit, setValue, setError } = useForm<TransferValues>({
    resolver: yupResolver(schema) as unknown as Resolver<TransferValues>,
    defaultValues: {
      transfer_date: initialDate,
      type: transfer ? (transfer.type ?? '') : (type ?? ''),
      vehicle_information: transfer?.vehicle_information || '',
      driver_information: transfer?.driver_information || '',
      source_cost_center_id: transfer?.source_cost_center?.id
        ? String(transfer.source_cost_center.id)
        : null,
      change_cost_center: transfer ? (transfer.cost_center_change_transfer ? 1 : 0) : 0,
      destination_cost_center_id: transfer?.destination_cost_center?.id
        ? String(transfer.destination_cost_center.id)
        : null,
      receivable_ledger_id:
        transfer?.receivable_ledger_id != null ? String(transfer.receivable_ledger_id) : null,
      destination_store_id: transfer
        ? transfer.destination_store_id != null
          ? String(transfer.destination_store_id)
          : null
        : type === 'cost center change'
          ? String(activeStore.id)
          : null,
      narration: transfer?.narration || '',
    },
  });
  const transferDate = useWatch({ control, name: 'transfer_date' });
  const sourceCostCenterId = useWatch({ control, name: 'source_cost_center_id' });
  const changeCostCenter = useWatch({ control, name: 'change_cost_center' });

  const isInternal = type === 'internal' || transfer?.type === 'Internal';
  const isExternal = type === 'external' || transfer?.type === 'External';
  const isCostCenterChange =
    type === 'cost center change' || transfer?.type === 'Cost Center Change';
  const showDestinationCostCenter = isCostCenterChange || (isExternal && changeCostCenter === 1);

  // ---- Options ----
  const productsQuery = useProductOptions();
  const storesQuery = useStoreOptions();
  const suggestionsQuery = useQuery({
    queryKey: inventoryTransferKeys.deliverySuggestions(orgId),
    queryFn: inventoryTransfersApi.deliverySuggestions,
  });
  const allCostCentersQuery = useQuery({
    queryKey: allCostCentersKey(orgId),
    queryFn: () => costCentersApi.listAll(),
    enabled: showDestinationCostCenter,
  });
  const ledgerOptions = useLedgerOptions(RECEIVABLE_LEDGER_GROUPS, showDestinationCostCenter);

  const products = productsQuery.data ?? [];
  const destinationStoreOptions = isInternal
    ? storeOptions(mainStore ? [mainStore] : (storesQuery.data ?? []), activeStore.id)
    : storeOptions((storesQuery.data ?? []) as Store[], activeStore.id);
  const userCostCenters = (authOrganization?.costCenters ?? []) as CostCenterLike[];
  const sourceCostCenterOptions = costCenterOptions(userCostCenters, { withNotSpecified: true });
  const destinationCostCenterOptions = costCenterOptions(
    (allCostCentersQuery.data ?? []) as CostCenterLike[],
    { withNotSpecified: true, removedIds: [sourceCostCenterId] }
  );

  const canBackdate = checkOrganizationPermission(PERMISSIONS.INVENTORY_TRANSFERS_BACKDATE);
  const canPostdate = checkOrganizationPermission(PERMISSIONS.INVENTORY_TRANSFERS_POSTDATE);
  const recordingStart = authOrganization?.organization.recording_start_date;
  const minDate = canBackdate
    ? recordingStart
      ? dayjs(recordingStart).toISOString()
      : null
    : dayjs().startOf('day').toISOString();
  const maxDate = canPostdate
    ? dayjs().add(10, 'year').endOf('year').toISOString()
    : dayjs().endOf('day').toISOString();

  const title = !transfer
    ? type === 'external'
      ? t.titles.newExternal
      : type === 'internal'
        ? t.titles.newInternal
        : type === 'cost center change'
          ? t.titles.newCostCenters
          : ''
    : format(t.titles.edit, { transferNo: transfer.transferNo });

  // ---- Mutation ----
  const saveMutation = useMutation({
    mutationFn: (payload: InventoryTransferPayload) =>
      transfer
        ? inventoryTransfersApi.update({ ...payload, id: transfer.id })
        : inventoryTransfersApi.create(payload),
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

  // ---- Item lines (web items state + InventoryTrasferItemForm callbacks) ----
  const updateLines = (update: (current: FormLine[]) => FormLine[]) => {
    if (pendingLines.current) pendingLines.current = update(pendingLines.current);
    setLines(update);
  };

  const saveLine = (line: TransferLine, index: number) => {
    if (index > -1) {
      updateLines((current) =>
        current.map((existing, position) =>
          position === index ? { ...line, uid: existing.uid } : existing
        )
      );
    } else {
      const uid = `new-${nextUid.current}`;
      nextUid.current += 1;
      updateLines((current) => [...current, { ...line, uid }]);
    }
    // WEB-QUIRK: saving a row editor also clears the "Add Item" form.
    setClearFormKey((key) => key + 1);
  };
  const removeLine = (index: number) =>
    updateLines((current) => current.filter((_, position) => position !== index));
  // Callback refs of the open item forms (the "Add Item" form and row editors).
  const setItemForm = (key: string, handle: TransferItemFormHandle | null) => {
    if (handle) itemForms.current.set(key, handle);
    else itemForms.current.delete(key);
  };

  // ---- Submit (web handleFormSubmit) ----
  const submitTransfer = (values: TransferValues, skipUnsavedCheck = false) => {
    if (lines.length === 0) {
      setItemsError(v.items.min);
      return;
    }
    const hasUnsavedItem = [...itemForms.current.values()].some((form) => form.isDirty());
    if (!skipUnsavedCheck && hasUnsavedItem) {
      setShowWarning(true);
      return;
    }
    saveTransfer(values, lines);
  };

  const saveTransfer = (values: TransferValues, list: FormLine[]) =>
    saveMutation.mutate({
      id: transfer?.id,
      transfer_date: values.transfer_date ?? '',
      type: values.type,
      vehicle_information: values.vehicle_information,
      driver_information: values.driver_information,
      source_cost_center_id: toId(values.source_cost_center_id),
      change_cost_center: values.change_cost_center,
      destination_cost_center_id: toId(values.destination_cost_center_id),
      source_store_id: sourceStoreId,
      receivable_ledger_id: values.receivable_ledger_id
        ? Number(values.receivable_ledger_id)
        : transfer?.receivable_ledger_id,
      destination_store_id: toId(values.destination_store_id),
      narration: values.narration,
      items: list.map((line) => ({
        product_id: line.product?.id || Number(line.product_id),
        quantity: line.quantity,
        measurement_unit_id: line.measurement_unit_id,
        conversion_factor: line.conversion_factor || 1,
      })),
    });

  const onSubmit = () => {
    setItemsError('');
    void handleSubmit((values) => submitTransfer(values))();
  };

  // Web "Add and Submit" adds the pending item(s), then calls an undefined saveMutation, so the
  // transfer is not submitted and Submit has to be pressed again.
  // Deviation (user decision, 2026-12-23): mobile saves the forms that hold input and, when they
  // are all valid, submits the transfer with the updated list.
  const addAndSubmit = async () => {
    // A second press while the first one runs does nothing.
    if (pendingLines.current) return;
    setShowWarning(false);
    pendingLines.current = lines;
    // The "Add Item" form goes first: saving a row editor clears it (re-key).
    const forms = [...itemForms.current.entries()]
      .sort(([a], [b]) => Number(b === ADD_FORM) - Number(a === ADD_FORM))
      .map(([, form]) => form)
      .filter((form) => form.isDirty());
    // The first form with errors stops the run, so no later row save clears it (re-key) and
    // its errors stay on screen.
    let allSaved = true;
    let nextLines = lines;
    try {
      for (const form of forms) {
        allSaved = await form.submit();
        if (!allSaved) break;
      }
      nextLines = pendingLines.current ?? lines;
    } finally {
      pendingLines.current = null;
    }
    if (allSaved) void handleSubmit((values) => saveTransfer(values, nextLines))();
  };

  // Web needs a second press here (its handler still sees the old "dirty" flag); mobile
  // clears the "Add Item" form and submits on the first press.
  const submitWithoutAdd = () => {
    setShowWarning(false);
    setClearFormKey((key) => key + 1);
    void handleSubmit((values) => submitTransfer(values, true))();
  };

  const warning = (
    <Dialog visible={showWarning} onDismiss={() => setShowWarning(false)}>
      <View style={styles.warningTitle}>
        <Dialog.Title style={styles.flex}>{t.titles.unsavedChanges}</Dialog.Title>
        <IconButton
          icon="close-circle-outline"
          iconColor={palette.primary}
          accessibilityLabel={dictionary.tooltips.close}
          onPress={() => setShowWarning(false)}
        />
      </View>
      <Dialog.Content>
        <Text>{t.messages.lastItemNotAdded}</Text>
      </Dialog.Content>
      <Dialog.Actions>
        <Button onPress={() => void addAndSubmit()}>{t.buttons.addAndSubmit}</Button>
        <Button textColor={palette.secondary} onPress={submitWithoutAdd}>
          {t.buttons.submitWithoutAdd}
        </Button>
      </Dialog.Actions>
    </Dialog>
  );

  return (
    <StoreOpsDialog
      title={title}
      cancelLabel={t.buttons.cancel}
      onDismiss={onClose}
      submitting={saveMutation.isPending}
      loading={storesQuery.isPending || suggestionsQuery.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      overlay={warning}
      actions={[{ key: 'submit', label: t.buttons.submit, onPress: onSubmit }]}
    >
      <Controller
        control={control}
        name="transfer_date"
        render={({ field, fieldState }) => (
          <DateTimeInput
            label={t.labels.transferDate}
            value={field.value}
            onChange={field.onChange}
            minDate={minDate}
            maxDate={maxDate}
            error={fieldState.error?.message}
          />
        )}
      />

      {isInternal ? (
        <SelectField
          control={control}
          name="destination_store_id"
          label={t.labels.destinationStore}
          options={destinationStoreOptions}
        />
      ) : null}

      {/* Sub stores (e.g. a tank under a depot) can receive an external transfer directly. */}
      {isExternal ? (
        <SelectField
          control={control}
          name="destination_store_id"
          label={t.labels.destination}
          options={destinationStoreOptions}
        />
      ) : null}

      <SelectField
        control={control}
        name="source_cost_center_id"
        // WEB-QUIRK: `type` is only passed when creating, so an edited transfer always shows
        // "Cost Center" here.
        label={type === 'cost center change' ? t.labels.sourceCostCenter : t.labels.costCenter}
        options={sourceCostCenterOptions}
        onSelect={(option) => {
          // WEB-QUIRK: on edit (no `type`) this also overwrites the destination cost center,
          // even on Cost Center Change transfers.
          if (type !== 'cost center change') {
            setValue('destination_cost_center_id', option.value, {
              shouldDirty: true,
              shouldValidate: true,
            });
          }
        }}
      />

      {isExternal ? (
        <Checkbox.Item
          label={t.labels.changeCostCenter}
          status={changeCostCenterChecked ? 'checked' : 'unchecked'}
          position="leading"
          mode="android"
          labelStyle={styles.checkboxLabel}
          style={styles.checkbox}
          onPress={() => {
            const checked = !changeCostCenterChecked;
            setChangeCostCenterChecked(checked);
            setValue('change_cost_center', checked ? 1 : 0, {
              shouldDirty: true,
              shouldValidate: true,
            });
          }}
        />
      ) : null}

      {showDestinationCostCenter ? (
        <>
          <SelectField
            control={control}
            name="destination_cost_center_id"
            label={t.labels.destinationCostCenter}
            options={destinationCostCenterOptions}
          />
          <SelectField
            control={control}
            name="receivable_ledger_id"
            label={t.labels.receivableAccount}
            options={ledgerOptions}
          />
        </>
      ) : null}

      {isExternal ? (
        <>
          <Controller
            control={control}
            name="vehicle_information"
            render={({ field }) => (
              <SuggestionField
                label={t.labels.vehicleInformation}
                value={field.value}
                onChange={field.onChange}
                suggestions={suggestionsQuery.data?.vehicles ?? []}
              />
            )}
          />
          <Controller
            control={control}
            name="driver_information"
            render={({ field }) => (
              <SuggestionField
                label={t.labels.driverInformation}
                value={field.value}
                onChange={field.onChange}
                suggestions={suggestionsQuery.data?.drivers ?? []}
              />
            )}
          />
        </>
      ) : null}

      <TextField
        control={control}
        name="narration"
        label={t.labels.narration}
        multiline
        numberOfLines={2}
      />

      <InventoryTransferItemForm
        key={clearFormKey}
        ref={(handle) => setItemForm(ADD_FORM, handle)}
        index={-1}
        lines={lines}
        products={products}
        storeId={activeStore.id}
        sourceCostCenterId={sourceCostCenterId}
        transferDate={transferDate}
        onSave={saveLine}
      />

      {itemsError && lines.length < 1 ? (
        <View style={[styles.itemsError, { borderColor: palette.error }]} accessibilityRole="alert">
          <Text style={{ color: palette.error }}>{itemsError}</Text>
        </View>
      ) : null}

      {lines.map((line, index) => (
        <InventoryTransferItemRow
          key={line.uid}
          formRef={(handle) => setItemForm(`row-${line.uid}`, handle)}
          line={line}
          index={index}
          lines={lines}
          products={products}
          storeId={activeStore.id}
          sourceCostCenterId={sourceCostCenterId}
          onSave={saveLine}
          onRemove={removeLine}
        />
      ))}
    </StoreOpsDialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  warningTitle: { flexDirection: 'row', alignItems: 'center', paddingRight: 8 },
  checkbox: { paddingHorizontal: 0 },
  checkboxLabel: { fontFamily: fonts.medium, textAlign: 'left' },
  itemsError: { borderRadius: 8, borderWidth: 1, padding: 12, marginVertical: 8 },
});
