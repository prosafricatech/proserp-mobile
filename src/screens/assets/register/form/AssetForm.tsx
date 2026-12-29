// Port of live-repo assets/register/AssetFormDialogContent.tsx: register an asset, edit one, or
// activate a draft (an asset converted from stock), with web's fields, rules and gates:
// - activate mode hides the product, identification and acquisition fields;
// - editing locks the financial terms once the asset has depreciation history;
// - create offers the capitalization journal (post_journal + credit_ledger_id) and the product
//   quick add (PRODUCTS_CREATE, type fixed to Asset);
// - the custodian needs Human Resources, the bookable switch and billing product need Asset
//   Bookings, and the cost center shows only when the user has more than one.
// Web opens it in a Dialog that goes full screen below lg (every phone); its inline quick add
// becomes ProductQuickAdd's full-screen form over this one.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import {
  assetRegisterApi,
  type AssetPayload,
} from '../../../../api/modules/assets/register/services';
import { DEPRECIATION_METHODS, type AssetDetail } from '../../../../api/modules/assets/types';
import type { ProductOption } from '../../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../../auth/AuthProvider';
import FormDialog from '../../../../components/common/FormDialog';
import InlineAlert from '../../../../components/common/InlineAlert';
import AmountField from '../../../../components/form/AmountField';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import LedgerSelect from '../../../../components/form/LedgerSelect';
import { SelectInput, type SelectOption } from '../../../../components/form/SelectField';
import TextField from '../../../../components/form/TextField';
import { MODULES } from '../../../../constants/modules';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import EmployeeSelector from '../../../humanResources/employees/EmployeeSelector';
import { ProductQuickAdd } from '../../../procurement/products/ProductQuickAdd';
import { invalidateAssetRegister } from '../shared/assetRegisterShared';
import { CheckboxRow, SectionTitle, useHelpToggle } from '../shared/AssetFormParts';
import {
  AssetCostCenterPicker,
  AssetProductPicker,
  AssetStorePicker,
} from '../shared/AssetPickers';
import {
  ASSET_FORM_FIELDS,
  ASSET_PRODUCT_TYPES,
  BILLING_PRODUCT_TYPES,
  assetFormDefaults,
  assetPayload,
  assetSchema,
  type AssetFormContext,
  type AssetFormMode,
  type AssetFormValues,
} from './assetFormModel';

const t = dictionary.assets.register;
const f = t.form;
const methods = dictionary.assets.common.depreciationMethods;

const METHOD_OPTIONS: SelectOption[] = DEPRECIATION_METHODS.map((method) => ({
  value: method,
  label: methods[method],
}));

// Web's edit-mode status select: only the two in-service statuses.
// WEB-QUIRK: web offers Edit for a disposed asset too; its status stays 'disposed', which this
// select does not list, so the select shows empty and the save sends 'disposed' back.
const STATUS_OPTIONS: SelectOption[] = [
  { value: 'active', label: t.list.status.active },
  { value: 'under_maintenance', label: t.list.status.under_maintenance },
];

// DateTimeInput keeps ISO strings; the form keeps web's YYYY-MM-DD.
const toIso = (day: string | null) => (day ? dayjs(day).toISOString() : null);
const toDay = (iso: string | null) => (iso ? dayjs(iso).format('YYYY-MM-DD') : null);

type Props = {
  mode: AssetFormMode;
  /** The asset to edit or activate, as the list holds it (web passes the list's copy too). */
  asset?: AssetDetail | null;
  onClose: () => void;
  /** The success message; the opener shows it once the form has closed. */
  onSaved: (message: string) => void;
};

export default function AssetForm({ mode, asset = null, onClose, onSaved }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, organizationHasSubscribed, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();

  // ---------- Gates (web) ----------
  const hrSubscribed = organizationHasSubscribed(MODULES.HUMAN_RESOURCES);
  const bookingsSubscribed = organizationHasSubscribed(MODULES.ASSET_BOOKINGS);
  const multiCostCenters = (authOrganization?.costCenters?.length ?? 0) > 1;
  const canQuickAddProduct =
    mode === 'create' && checkOrganizationPermission([PERMISSIONS.PRODUCTS_CREATE]);

  // Web: once depreciation has been charged, the financial terms can no longer change.
  const financialsLocked =
    mode === 'edit' &&
    Boolean(asset?.latest_depreciation_entry || asset?.depreciation_entries?.length);

  const [postJournal, setPostJournal] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [addedProduct, setAddedProduct] = useState<ProductOption | null>(null);
  const [notice, setNotice] = useState('');

  const bookableHelp = useHelpToggle(f.help.isBookable);
  const billingHelp = useHelpToggle(f.help.billingProduct);

  // ---------- Form ----------
  const schema = useMemo(() => assetSchema(mode), [mode]);
  const { control, handleSubmit, setValue, setError } = useForm<AssetFormValues, AssetFormContext>({
    resolver: yupResolver(schema) as never,
    context: { postJournal },
    defaultValues: assetFormDefaults(asset),
  });

  const method = useWatch({ control, name: 'depreciation_method' });
  const isBookable = useWatch({ control, name: 'is_bookable' });

  // ---------- Save (web addAsset / updateAsset / activateAsset) ----------
  const saveAsset = useMutation({
    mutationFn: (payload: AssetPayload) => {
      if (asset && mode === 'activate') {
        return assetRegisterApi.activate({ ...payload, id: asset.id });
      }
      if (asset && mode === 'edit') {
        return assetRegisterApi.update({ ...payload, id: asset.id });
      }
      return assetRegisterApi.add(payload);
    },
    onSuccess: () => {
      invalidateAssetRegister(queryClient, organizationId);
      // Web shows its own text here, not the server's message.
      onSaved(
        mode === 'activate'
          ? f.messages.activateSuccess
          : mode === 'edit'
            ? f.messages.updateSuccess
            : f.messages.createSuccess
      );
      onClose();
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) => {
        if (ASSET_FORM_FIELDS.has(field as keyof AssetFormValues)) {
          setError(field as keyof AssetFormValues, { type: 'server', message });
        }
      });
      setNotice(getErrorMessage(error, dictionary.masters.common.failed));
    },
  });

  const submit = handleSubmit((values) => {
    const payload = assetPayload(values);
    saveAsset.mutate(mode === 'create' ? { ...payload, post_journal: postJournal } : payload);
  });

  // ---------- Product quick add (web setAddedProduct → ProductSelect selects it) ----------
  const productAdded = (product: ProductOption) => {
    setAddedProduct(product);
    setValue('product_id', product.id, { shouldValidate: true, shouldDirty: true });
  };

  const title = mode === 'activate' ? f.activateTitle : mode === 'edit' ? f.editTitle : f.title;

  return (
    <>
      <FormDialog
        title={title}
        cancelLabel={f.buttons.cancel}
        submitLabel={mode === 'activate' ? f.buttons.activate : f.buttons.save}
        submitting={saveAsset.isPending}
        errorMessage={notice}
        onErrorDismiss={() => setNotice('')}
        onDismiss={onClose}
        onSubmit={() => void submit()}
      >
        {/* ---------- What was acquired (not while activating) ---------- */}
        {mode !== 'activate' ? (
          <>
            <SectionTitle>{f.sections.product}</SectionTitle>
            <View style={styles.row}>
              <View style={styles.flex}>
                <Controller
                  control={control}
                  name="product_id"
                  render={({ field: { value, onChange }, fieldState: { error } }) => (
                    <AssetProductPicker
                      label={f.labels.product}
                      value={value}
                      onChange={(product) => onChange(product?.id ?? null)}
                      allowedTypes={ASSET_PRODUCT_TYPES}
                      showType={false}
                      saved={asset?.product_item?.product}
                      addedProduct={addedProduct}
                      disabled={mode === 'edit'}
                      error={error?.message}
                    />
                  )}
                />
              </View>
              {canQuickAddProduct ? (
                <IconButton
                  icon="plus"
                  mode="outlined"
                  style={styles.sideButton}
                  accessibilityLabel={dictionary.tooltips.addNewProduct}
                  onPress={() => setQuickAddOpen(true)}
                />
              ) : null}
            </View>
            <TextField control={control} name="identification" label={f.labels.identification} />
          </>
        ) : null}

        {/* ---------- Cost ---------- */}
        <SectionTitle>{f.sections.cost}</SectionTitle>
        {mode !== 'activate' ? (
          <>
            {/* WEB-QUIRK: web keeps the acquisition date and cost editable when the financials
                are locked; it disables only the salvage value, the accumulated depreciation and
                the depreciation terms. */}
            <Controller
              control={control}
              name="acquisition_date"
              render={({ field: { value, onChange }, fieldState: { error } }) => (
                <View style={styles.dateField}>
                  <DateTimeInput
                    label={f.labels.acquisitionDate}
                    withTime={false}
                    value={toIso(value)}
                    error={error?.message}
                    onChange={(next) => onChange(toDay(next))}
                  />
                </View>
              )}
            />
            <AmountField
              control={control}
              name="acquisition_cost"
              label={f.labels.acquisitionCost}
            />
          </>
        ) : null}
        <AmountField
          control={control}
          name="salvage_value"
          label={f.labels.salvageValue}
          disabled={financialsLocked}
        />
        {mode !== 'activate' ? (
          <AmountField
            control={control}
            name="accumulated_depreciation_bf"
            label={f.labels.accumulatedDepreciationBf}
            disabled={financialsLocked}
          />
        ) : null}

        {/* ---------- Depreciation ---------- */}
        <SectionTitle>{f.sections.depreciation}</SectionTitle>
        {financialsLocked ? (
          <View style={styles.alert}>
            <InlineAlert severity="info">{f.help.financialsLocked}</InlineAlert>
          </View>
        ) : null}
        <Controller
          control={control}
          name="depreciation_method"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <SelectInput
              label={f.labels.depreciationMethod}
              options={METHOD_OPTIONS}
              value={value}
              error={error?.message}
              disabled={financialsLocked}
              onChange={(option) => onChange(option.value)}
            />
          )}
        />
        {method === 'straight_line' ? (
          <AmountField
            control={control}
            name="useful_life_months"
            label={f.labels.usefulLifeMonths}
            disabled={financialsLocked}
          />
        ) : null}
        {method === 'reducing_balance' || method === 'fixed_percentage' ? (
          <AmountField
            control={control}
            name="depreciation_rate"
            label={f.labels.depreciationRate}
            disabled={financialsLocked}
          />
        ) : null}
        <Controller
          control={control}
          name="depreciation_start_date"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <View style={styles.dateField}>
              <DateTimeInput
                label={f.labels.depreciationStartDate}
                withTime={false}
                value={toIso(value)}
                error={error?.message}
                disabled={financialsLocked || method === 'none'}
                onChange={(next) => onChange(toDay(next))}
              />
            </View>
          )}
        />

        {/* ---------- Location ---------- */}
        <SectionTitle>{f.sections.location}</SectionTitle>
        {mode === 'edit' ? (
          <Controller
            control={control}
            name="status"
            render={({ field: { value, onChange } }) => (
              <SelectInput
                label={f.labels.status}
                options={STATUS_OPTIONS}
                value={value}
                onChange={(option) => onChange(option.value)}
              />
            )}
          />
        ) : null}
        <Controller
          control={control}
          name="current_store_id"
          render={({ field: { value, onChange }, fieldState: { error } }) => (
            <AssetStorePicker
              label={f.labels.store}
              value={value}
              onChange={(store) => onChange(store?.id ?? null)}
              saved={asset?.current_store}
              error={error?.message}
            />
          )}
        />
        {hrSubscribed ? (
          <Controller
            control={control}
            name="current_custodian_id"
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <View style={styles.row}>
                <View style={styles.flex}>
                  <EmployeeSelector
                    label={f.labels.custodian}
                    value={value}
                    error={error?.message}
                    onChange={(employee) => onChange(employee?.id ?? null)}
                  />
                </View>
                {/* Web's Autocomplete clear button. */}
                {value ? (
                  <IconButton
                    icon="close"
                    style={styles.sideButton}
                    accessibilityLabel={t.mobile.clearSelection}
                    onPress={() => onChange(null)}
                  />
                ) : null}
              </View>
            )}
          />
        ) : null}
        {multiCostCenters ? (
          <Controller
            control={control}
            name="cost_center_id"
            render={({ field: { value, onChange }, fieldState: { error } }) => (
              <AssetCostCenterPicker
                label={f.labels.costCenter}
                value={value}
                onChange={onChange}
                saved={asset?.cost_center}
                error={error?.message}
              />
            )}
          />
        ) : null}
        {bookingsSubscribed ? (
          <>
            <Controller
              control={control}
              name="is_bookable"
              render={({ field: { value, onChange } }) => (
                <CheckboxRow
                  label={f.labels.isBookable}
                  checked={!!value}
                  onToggle={() => onChange(!value)}
                  right={bookableHelp.button}
                />
              )}
            />
            {bookableHelp.hint}
          </>
        ) : null}
        {bookingsSubscribed && isBookable ? (
          <>
            <View style={styles.row}>
              <View style={styles.flex}>
                <Controller
                  control={control}
                  name="billing_product_id"
                  render={({ field: { value, onChange }, fieldState: { error } }) => (
                    <AssetProductPicker
                      label={f.labels.billingProduct}
                      value={value}
                      onChange={(product) => onChange(product?.id ?? null)}
                      allowedTypes={BILLING_PRODUCT_TYPES}
                      saved={asset?.billing_product}
                      error={error?.message}
                    />
                  )}
                />
              </View>
              <View style={styles.sideButton}>{billingHelp.button}</View>
            </View>
            {billingHelp.hint}
          </>
        ) : null}
        <TextField
          control={control}
          name="remarks"
          label={f.labels.remarks}
          multiline
          numberOfLines={2}
        />

        {/* ---------- Capitalization journal (create only) ---------- */}
        {mode === 'create' ? (
          <>
            <CheckboxRow
              label={f.labels.postJournal}
              checked={postJournal}
              onToggle={() => setPostJournal((current) => !current)}
            />
            <Text variant="bodySmall" style={[styles.caption, { color: palette.textSecondary }]}>
              {f.help.postJournal}
            </Text>
            {postJournal ? (
              <Controller
                control={control}
                name="credit_ledger_id"
                render={({ field: { value, onChange }, fieldState: { error } }) => (
                  <LedgerSelect
                    label={f.labels.creditLedger}
                    value={value}
                    error={error?.message}
                    onChange={(ledger) => onChange(ledger?.id ?? null)}
                  />
                )}
              />
            ) : null}
          </>
        ) : null}
      </FormDialog>

      {quickAddOpen ? (
        <ProductQuickAdd
          fixedType="Asset"
          title={dictionary.procurement.forms.purchases.itemForm.titles.quickProductRegistration}
          onClose={() => setQuickAddOpen(false)}
          onAdded={productAdded}
          onNotice={setNotice}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  flex: { flex: 1 },
  // Lines a side button up with the input (the field label sits above it).
  sideButton: { marginTop: 25 },
  alert: { marginBottom: 12 },
  // DateTimeInput leaves no room under itself unless it shows an error.
  dateField: { marginBottom: 12 },
  caption: { marginBottom: 12 },
});
