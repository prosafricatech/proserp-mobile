// Port of live-repo production/boms/form/BillOfMaterialForm.jsx, with the EditBillOfMaterial
// loader of BillOfMaterialItemAction.jsx: a new bill of materials, or one loaded for editing.
// The output product (Inventory products, with web's quick registration) with its quantity and
// unit; the form that adds an input product; a card per input product with its alternatives
// (BillOfMaterialItemRow). At least one input product is required.
//
// On success the form closes, the list shows the server's message, and the BOMs list, the BOM's
// details and the batch form's "Use BOM" options are refreshed. Server field errors show on the
// header fields and the lines, and the message in the snackbar, as web's.
//
// Deviation (user decision, 2026-12-23): web warns about a typed line that was not added, but its
// "Add and Submit" saves the BOM without that line, and rows being edited or typed alternatives
// are left out. Mobile asks every open line form (the add form, rows being edited, alternative
// forms); "Add and Submit" applies the ones holding input in screen order, stops at the first
// with errors, then saves once with the updated lines. "Submit without add" keeps what was typed
// in case the save fails (web empties the add form first).

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useRef, useState } from 'react';
import { type Path, type Resolver, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Button, Dialog, Portal, Text } from 'react-native-paper';
import * as yup from 'yup';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import { billOfMaterialsApi } from '../../../../api/modules/manufacturing/billOfMaterials/services';
import type {
  BillOfMaterial,
  BillOfMaterialDetail,
  BillOfMaterialPayload,
  MfgProduct,
  MfgUnitOption,
} from '../../../../api/modules/manufacturing/types';
import { useAuth } from '../../../../auth/AuthProvider';
import FormDialog from '../../../../components/common/FormDialog';
import InlineAlert from '../../../../components/common/InlineAlert';
import { EmptyState, ErrorState } from '../../../../components/common/ScreenState';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { ProductQuickAdd } from '../../../procurement/products/ProductQuickAdd';
import { useProductOptions } from '../../../procurement/shared/useProcurementOptions';
import { mfgKeys } from '../../manufacturingQueries';
import { isUnavailableOffline, useBomDetails } from '../../shared/manufacturingReferenceQueries';
import BillOfMaterialItemRow from './BillOfMaterialItemRow';
import BomLineForm from './BomLineForm';
import BomProductFields from './BomProductFields';
import {
  defaultUnitOf,
  firstMessage,
  isInventory,
  itemLinesOf,
  itemsPayload,
  newLineKey,
  type BomLineValues,
  type BomProducts,
  type ItemLine,
  type ItemRowHandle,
  type LineFormHandle,
} from './bomFormLines';

const t = dictionary.manufacturing.boms;
const v = t.validation;
const common = dictionary.masters.common;
const tips = dictionary.tooltips;

const NO_PRODUCTS: MfgProduct[] = [];

type FormValues = {
  id?: number;
  product: MfgProduct | null;
  product_id?: number;
  quantity?: number;
  measurement_unit_id: number | null;
  conversion_factor?: number;
  unit_symbol?: string | null;
  items: ItemLine[];
};

// Web validationSchema.
const schema = yup.object({
  product_id: yup.number().required(v.productRequired).typeError(v.productRequired),
  // WEB-QUIRK: web's rule for the output quantity never runs (yup 1 hands its `when` function the
  // product inside an array), so the quantity is not checked here; the server decides.
  quantity: yup.number(),
  items: yup
    .array()
    .min(1, v.atLeastOneInput)
    .typeError(v.atLeastOneInput)
    .of(
      yup.object({
        product_id: yup
          .number()
          .required(v.inputProductRequired)
          .positive(v.inputProductRequired)
          .typeError(v.inputProductRequired),
        quantity: yup
          .number()
          .required(v.quantityRequired)
          .positive(v.quantityRequired)
          .typeError(v.quantityRequired),
      })
    ),
});

const resolver = yupResolver(schema) as unknown as Resolver<FormValues>;

// Server validation errors shown on a field or a line (the rest go to the snackbar only).
const FORM_FIELDS = new Set(['product_id', 'quantity', 'measurement_unit_id', 'items']);
const LINE_FIELD =
  /^items\.\d+\.(?:alternatives\.\d+\.)?(?:product_id|quantity|measurement_unit_id)$/;

// Web defaultValues: an empty form, or the BOM with each line's product option.
function defaultsOf(bom: BillOfMaterialDetail | undefined, products: MfgProduct[]): FormValues {
  if (!bom) {
    return {
      id: undefined,
      product: null,
      product_id: undefined,
      quantity: undefined,
      measurement_unit_id: null,
      conversion_factor: 1,
      items: [],
    };
  }
  return {
    id: bom.id,
    product: products.find((option) => option.id === bom.product?.id) ?? bom.product ?? null,
    product_id: bom.product?.id,
    quantity: bom.quantity,
    measurement_unit_id: bom.measurement_unit_id
      ? bom.measurement_unit_id
      : (bom.measurement_unit?.id ?? null),
    conversion_factor: bom.conversion_factor,
    items: itemLinesOf(bom, products),
  };
}

export type BillOfMaterialFormProps = {
  /** The list row to edit; without it the form creates a BOM. */
  billOfMaterial?: BillOfMaterial;
  onClose: () => void;
  /** The server's success message, shown by the list once the form has closed. */
  onSaved: (message: string) => void;
};

export default function BillOfMaterialForm({
  billOfMaterial,
  onClose,
  onSaved,
}: BillOfMaterialFormProps) {
  const editing = !!billOfMaterial;

  // ---------- Queries ----------
  // Web ['billOfMaterialDetails', { id }] (EditBillOfMaterial) and ProductsSelectProvider.
  const detailQuery = useBomDetails(billOfMaterial?.id, { enabled: editing });
  const productsQuery = useProductOptions();
  const allProducts = productsQuery.data ?? NO_PRODUCTS;
  const products = useMemo<BomProducts>(
    () => ({ all: allProducts, inventory: allProducts.filter(isInventory) }),
    [allProducts]
  );

  // Web shows a progress bar while the BOM (re)loads, then the form from that copy. Mobile also
  // waits for the product options, for a new BOM too (the pickers and the lines' units come from
  // them; offline or failed, an empty picker would explain nothing), and keeps the form as it is
  // if the BOM reloads while it is open.
  const [loaded, setLoaded] = useState<BillOfMaterialDetail | null>(null);
  if (editing && !loaded && detailQuery.data && !detailQuery.isFetching && productsQuery.data) {
    setLoaded(detailQuery.data);
  }

  if (editing ? !loaded : !productsQuery.data) {
    const failed =
      detailQuery.isError && !detailQuery.data
        ? { error: detailQuery.error, retry: () => void detailQuery.refetch() }
        : productsQuery.isError && !productsQuery.data
          ? { error: productsQuery.error, retry: () => void productsQuery.refetch() }
          : null;
    // Offline with nothing loaded, the queries wait for the network.
    const offline =
      !failed && (isUnavailableOffline(detailQuery) || isUnavailableOffline(productsQuery));

    return (
      <FormDialog
        title={editing ? t.titles.edit : t.titles.new}
        cancelLabel={t.buttons.cancel}
        submitLabel={t.buttons.submit}
        loading={!failed && !offline}
        submitDisabled
        onDismiss={onClose}
        onSubmit={() => undefined}
      >
        {failed ? (
          <ErrorState error={failed.error} onRetry={failed.retry} />
        ) : (
          <EmptyState message={dictionary.offline.notAvailableOffline} />
        )}
      </FormDialog>
    );
  }

  return (
    <BomFormDialog
      bom={loaded ?? undefined}
      products={products}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

type DialogProps = {
  bom?: BillOfMaterialDetail;
  products: BomProducts;
  onClose: () => void;
  onSaved: (message: string) => void;
};

function BomFormDialog({ bom, products, onClose, onSaved }: DialogProps) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const canAddProduct = checkOrganizationPermission([PERMISSIONS.PRODUCTS_CREATE]);
  const [notice, setNotice] = useState('');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [addedProduct, setAddedProduct] = useState<MfgProduct | null>(null);
  const [showWarning, setShowWarning] = useState(false);

  // ---------- Form ----------
  const {
    control,
    handleSubmit,
    getValues,
    setValue,
    setError,
    formState: { errors, isSubmitted },
  } = useForm<FormValues>({ resolver, defaultValues: defaultsOf(bom, products.all) });

  const product = useWatch({ control, name: 'product' });
  const unitId = useWatch({ control, name: 'measurement_unit_id' });
  const unitSymbol = useWatch({ control, name: 'unit_symbol' });
  const quantity = useWatch({ control, name: 'quantity' });
  const items = useWatch({ control, name: 'items' }) ?? [];

  // ---------- Output product ----------
  // Web ProductSelect onChange: the product in its first unit.
  // WEB-QUIRK: the conversion factor of a unit picked for the previous product stays.
  const pickProduct = (next: MfgProduct) => {
    setValue('product_id', next.id, { shouldDirty: true, shouldValidate: true });
    setValue('product', next, { shouldDirty: true });
    setValue('measurement_unit_id', defaultUnitOf(next), { shouldDirty: true });
  };

  // Web's unit select: a product with a primary unit takes the picked unit and its factor (a
  // product with one unit has nothing to change).
  const pickUnit = (unit: MfgUnitOption) => {
    if (!product?.primary_unit) return;
    setValue('conversion_factor', unit.conversion_factor, { shouldDirty: true });
    setValue('measurement_unit_id', unit.id, { shouldDirty: true });
  };

  // Web addedProduct: the registered product is picked, and its unit symbol kept.
  const productAdded = (added: MfgProduct) => {
    setAddedProduct(added);
    setValue('unit_symbol', added.measurement_unit?.symbol ?? null, { shouldDirty: true });
    pickProduct(added);
    setQuickAddOpen(false);
  };

  // ---------- Lines ----------
  // Web setItems. Read and written through the form, so the lines "Add and Submit" applies are
  // in the list it saves in the same press.
  const updateItems = (update: (current: ItemLine[]) => ItemLine[]) =>
    setValue('items', update(getValues('items') ?? []), {
      shouldDirty: true,
      shouldValidate: isSubmitted,
    });

  // Web's add form: the new line goes at the end, with no alternatives yet. (The item form never
  // empties a quantity to null: web sets 0.)
  const addItem = (values: BomLineValues) =>
    updateItems((current) => [
      ...current,
      { ...values, quantity: values.quantity ?? undefined, key: newLineKey(), alternatives: [] },
    ]);

  // The BOM's checks and the server's messages, by line.
  const lineErrors = Array.isArray(errors.items) ? (errors.items as unknown[]) : [];
  const alternativeErrorsOf = (position: number) => {
    const alternatives = (lineErrors[position] as { alternatives?: unknown } | undefined)
      ?.alternatives;
    return Array.isArray(alternatives) ? alternatives.map((error) => firstMessage(error)) : [];
  };

  // ---------- Open line forms ("Add and Submit") ----------
  const addForm = useRef<LineFormHandle | null>(null);
  const rows = useRef(new Map<string, ItemRowHandle>());
  const trackRow = (key: string, handle: ItemRowHandle | null) => {
    if (handle) rows.current.set(key, handle);
    else rows.current.delete(key);
  };

  const hasUnaddedLine = () =>
    !!addForm.current?.isDirty() || [...rows.current.values()].some((row) => row.hasUnaddedLine());

  // The add form first, then each row in list order; false at the first form with errors.
  const applyUnaddedLines = async () => {
    const add = addForm.current;
    if (add?.isDirty() && !(await add.submit())) return false;
    for (const line of getValues('items') ?? []) {
      const row = rows.current.get(line.key);
      if (row?.hasUnaddedLine() && !(await row.applyUnaddedLines())) return false;
    }
    return true;
  };

  // ---------- Save ----------
  const saveBom = useMutation({
    mutationFn: (payload: BillOfMaterialPayload) =>
      bom ? billOfMaterialsApi.update({ ...payload, id: bom.id }) : billOfMaterialsApi.add(payload),
    onSuccess: (data) => {
      // Web ['billOfMaterials']. Mobile also refreshes the BOM's details and the "Use BOM"
      // options, which web reads fresh.
      void queryClient.invalidateQueries({
        queryKey: mfgKeys.billOfMaterials.list(organizationId),
      });
      void queryClient.invalidateQueries({
        queryKey: mfgKeys.billOfMaterials.options(organizationId),
      });
      if (bom) {
        void queryClient.invalidateQueries({
          queryKey: mfgKeys.billOfMaterials.detail(organizationId, bom.id),
        });
      }
      onClose();
      onSaved(data?.message || (bom ? common.saved : common.created));
    },
    onError: (error) => {
      Object.entries(getFieldErrors(error)).forEach(([field, message]) => {
        if (FORM_FIELDS.has(field) || LINE_FIELD.test(field)) {
          setError(field as Path<FormValues>, { type: 'server', message });
        }
      });
      setNotice(getErrorMessage(error, common.failed));
    },
  });

  // Web sends the whole form.
  const save = (values: FormValues) => {
    const { items: lines, ...header } = values;
    saveBom.mutate({
      ...header,
      // Checked above: a product is picked.
      product_id: header.product_id as number,
      items: itemsPayload(lines),
    });
  };

  // One press at a time: the checks are async, so a quick second press would save twice.
  const busy = useRef(false);
  const runOnce = async (task: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await task();
    } finally {
      busy.current = false;
    }
  };

  // Web onSubmit: the BOM is checked first; then a typed line that is not on the list asks.
  const submit = () =>
    runOnce(() =>
      handleSubmit((values) => {
        if (hasUnaddedLine()) {
          setShowWarning(true);
          return;
        }
        save(values);
      })()
    );

  const submitWithoutAdd = () => {
    setShowWarning(false);
    void runOnce(() => handleSubmit(save)());
  };

  const addAndSubmit = () => {
    setShowWarning(false);
    void runOnce(async () => {
      if (await applyUnaddedLines()) await handleSubmit(save)();
    });
  };

  // ---------- Render ----------
  return (
    <>
      <FormDialog
        title={bom ? t.titles.edit : t.titles.new}
        cancelLabel={t.buttons.cancel}
        submitLabel={t.buttons.submit}
        submitting={saveBom.isPending}
        errorMessage={notice}
        onErrorDismiss={() => setNotice('')}
        onDismiss={onClose}
        onSubmit={() => void submit()}
      >
        <View style={styles.section}>
          <BomProductFields
            productLabel={t.labels.outputProduct}
            addProductLabel={tips.addNewOutputProduct}
            inventory={products.inventory}
            addedProduct={addedProduct}
            product={product}
            unitId={unitId}
            unitSymbol={unitSymbol}
            quantity={quantity}
            productError={errors.product_id?.message}
            unitError={errors.measurement_unit_id?.message}
            quantityError={errors.quantity?.message}
            onPickProduct={pickProduct}
            onPickUnit={pickUnit}
            // Web: a cleared quantity is 0.
            onQuantityChange={(value) =>
              setValue('quantity', value ?? 0, { shouldDirty: true, shouldValidate: true })
            }
            onAddProduct={canAddProduct ? () => setQuickAddOpen(true) : undefined}
          />
        </View>

        <View style={styles.section}>
          <BomLineForm
            kind="item"
            products={products}
            onSave={addItem}
            onNotice={setNotice}
            ref={(handle) => {
              addForm.current = handle;
            }}
          />

          {/* Web shows the list's message only while it is empty. */}
          {errors.items?.message && items.length < 1 ? (
            <InlineAlert severity="error">{errors.items.message}</InlineAlert>
          ) : null}

          {items.map((item, position) => (
            <BillOfMaterialItemRow
              key={item.key}
              item={item}
              products={products}
              error={firstMessage(lineErrors[position], 'alternatives')}
              alternativeErrors={alternativeErrorsOf(position)}
              onChange={(update) =>
                updateItems((current) =>
                  current.map((line) => (line.key === item.key ? update(line) : line))
                )
              }
              onRemove={() =>
                updateItems((current) => current.filter((line) => line.key !== item.key))
              }
              onNotice={setNotice}
              ref={(handle) => trackRow(item.key, handle)}
            />
          ))}
        </View>
      </FormDialog>

      {quickAddOpen ? (
        <ProductQuickAdd
          title={t.titles.quickOutput}
          onClose={() => setQuickAddOpen(false)}
          onAdded={productAdded}
          onNotice={setNotice}
        />
      ) : null}

      <Portal>
        <Dialog visible={showWarning} onDismiss={() => setShowWarning(false)}>
          <Dialog.Title>{t.dialogs.unsavedChanges}</Dialog.Title>
          <Dialog.Content>
            <Text>{t.dialogs.lastItemNotAdded}</Text>
          </Dialog.Content>
          <Dialog.Actions style={styles.stackedActions}>
            <Button mode="contained" onPress={addAndSubmit}>
              {t.buttons.addAndSubmit}
            </Button>
            <Button mode="outlined" textColor={palette.secondary} onPress={submitWithoutAdd}>
              {t.buttons.submitWithoutAdd}
            </Button>
            <Button onPress={() => setShowWarning(false)}>{t.buttons.cancel}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8, marginBottom: 12 },
  stackedActions: { flexDirection: 'column', alignItems: 'stretch', gap: 8 },
});
