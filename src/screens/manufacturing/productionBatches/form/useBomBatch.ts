// Port of the "Use BOM" state of live-repo production/batches/form/ProductionBatchesForm2.jsx,
// OutputsItemForm2.jsx and InventoryInputsItemForm2.jsx: the picked BOM and its details (read
// fresh, as web's billOfMaterialDetails is), the single output, and one inventory input per BOM
// item (its product or one of its alternatives, a store with the balance there, the used quantity
// and remarks). The lines live in the batch form's `inventory_inputs` and `outputs`.
//
// Deviations (mobile saves what the screen shows):
// - Picking another BOM starts its output and inputs afresh, and clearing the BOM clears them;
//   web keeps the previous BOM's output (its product included) and sends the cleared BOM's
//   inputs unseen.
// - The used quantity follows what the screen shows: web rescales the shown used quantity when
//   the produced quantity or the product changes but keeps sending the old one.
// - A failed BOM or balance request shows its error; web waits or drops it silently.

import { onlineManager, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useRef, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { getErrorMessage } from '../../../../api/client';
import { billOfMaterialsApi } from '../../../../api/modules/manufacturing/billOfMaterials/services';
import type {
  BatchInventoryInput,
  BatchOutput,
  BillOfMaterialDetail,
  BomAlternative,
  BomItem,
  WorkCenter,
} from '../../../../api/modules/manufacturing/types';
import { productsApi } from '../../../../api/modules/procurement/products/services';
import type { ProductStoreBalancesParams } from '../../../../api/modules/procurement/products/types';
import { useAuth } from '../../../../auth/AuthProvider';
import { dictionary } from '../../../../i18n';
import { mfgKeys } from '../../manufacturingQueries';
import { type BatchFormValues, scaledQuantity } from './batchForm';

const t = dictionary.manufacturing.batches;

/** The option picked for a BOM item: 'main' (its own product) or `alt-${k}` (an alternative). */
export type BomChoice = string;
export const MAIN_CHOICE = 'main';

/** The BOM item or alternative a line consumes (web currentItems[index]). */
export function chosenItem(
  bom: BillOfMaterialDetail,
  index: number,
  choice: BomChoice | undefined
): BomItem | BomAlternative {
  const item = bom.items[index];
  if (!choice || choice === MAIN_CHOICE) return item;
  return item.alternatives?.[Number(choice.slice('alt-'.length))] ?? item;
}

/** Web OutputsItemForm2 defaultOutput: the BOM's product, its quantity, 100% of the value. */
function defaultOutput(bom: BillOfMaterialDetail): BatchOutput {
  return {
    product_id: bom.product.id,
    expectedQunatity: bom.quantity,
    product: bom.product,
    quantity: bom.quantity,
    value_percentage: 100,
    remarks: '',
    measurement_unit_id: bom.measurement_unit?.id,
    conversion_factor: bom.conversion_factor,
  };
}

/** Web OutputsItemForm2 defaultInputs: a line per BOM item, dated at the end date (else now). */
function defaultLines(bom: BillOfMaterialDetail, endDate: string | null): BatchInventoryInput[] {
  return bom.items.map((item) => ({
    product_id: item.product_id || item.product.id,
    consumption_date: endDate ? endDate : dayjs().toISOString(),
    product: item.product,
    measurement_unit_id: item.measurement_unit_id || item.measurement_unit?.id,
    conversion_factor: item.conversion_factor,
    quantity: item.quantity,
    store_id: null,
    available_balance: null,
    unit_cost: null,
    remarks: '',
  }));
}

type Options = {
  form: UseFormReturn<BatchFormValues>;
  workCenter: WorkCenter;
  /** The form's snackbar. */
  onNotice: (message: string) => void;
};

export function useBomBatch({ form, workCenter, onNotice }: Options) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const { getValues, setValue, getFieldState, trigger } = form;

  const [bomId, setBomId] = useState<number | null>(null);
  const [bom, setBom] = useState<BillOfMaterialDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [choices, setChoices] = useState<Record<number, BomChoice>>({});
  const [retrieving, setRetrieving] = useState<Record<number, boolean>>({});
  // Web keeps the output's store when the output goes (selected_store_id).
  const [selectedStoreId, setSelectedStoreId] = useState<number | null>(null);

  // The latest BOM request, and each line's latest balance request: older answers are dropped.
  const bomRequest = useRef(0);
  const balanceRequests = useRef(new Map<number, number>());

  // ---------- Form values ----------
  const setLines = (next: BatchInventoryInput[]) => {
    setValue('inventory_inputs', next, { shouldDirty: true });
    // Errors already shown follow the change (web validates the changed line).
    if (getFieldState('inventory_inputs').error) void trigger('inventory_inputs');
  };
  const updateLine = (index: number, update: (line: BatchInventoryInput) => BatchInventoryInput) =>
    setLines(getValues('inventory_inputs').map((line, i) => (i === index ? update(line) : line)));
  const setOutputs = (next: BatchOutput[]) =>
    setValue('outputs', next, { shouldDirty: true, shouldValidate: true });

  /** Every line's used quantity for this output, from the item or alternative it consumes. */
  const rescaleLines = (output: BatchOutput | undefined) => {
    if (!bom) return;
    setLines(
      getValues('inventory_inputs').map((line, index) =>
        bom.items[index]
          ? {
              ...line,
              quantity: scaledQuantity(chosenItem(bom, index, choices[index]).quantity, output),
            }
          : line
      )
    );
  };

  // ---------- BOM (web retrieveBillOfMaterialDetails) ----------
  const pickBom = async (id: number | null) => {
    // Online only: offline, the BOM cannot be read (the picked BOM stays).
    if (id !== null && !onlineManager.isOnline()) {
      onNotice(dictionary.offline.status.offline);
      return;
    }
    const request = ++bomRequest.current;
    balanceRequests.current.clear();
    setRetrieving({});
    setBomId(id);
    if (id === null) {
      setBom(null);
      setChoices({});
      setOutputs([]);
      setLines([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const details = await queryClient.fetchQuery({
        queryKey: mfgKeys.billOfMaterials.detail(organizationId, id),
        queryFn: () => billOfMaterialsApi.show(id),
        // Web reads the BOM from the server on every pick.
        staleTime: 0,
      });
      if (request !== bomRequest.current) return;
      setBom(details);
      setChoices({});
      setOutputs([]);
      setLines(defaultLines(details, getValues('end_date')));
    } catch (error) {
      if (request !== bomRequest.current) return;
      setBomId(bom?.id ?? null);
      onNotice(getErrorMessage(error, t.mobile.bomFailed));
    } finally {
      if (request === bomRequest.current) setLoading(false);
    }
  };

  // ---------- Output (web OutputsItemForm2 handleOutputChange) ----------
  // The output starts from the BOM's (its quantity, 100% of the value) at the first change, keeps
  // what was set before, and takes the changed field.
  const applyOutput = (patch: Partial<BatchOutput>, storeId: number | null) => {
    if (!bom) return;
    const current = getValues('outputs')[0];
    const next: BatchOutput = {
      ...defaultOutput(bom),
      store_id: storeId ?? undefined,
      ...(current || {}),
      ...patch,
    };
    setOutputs([next]);
    if (!current || 'quantity' in patch) rescaleLines(next);
  };

  const changeOutputStore = (storeId: number | null) => {
    setSelectedStoreId(storeId);
    applyOutput({ store_id: storeId ?? undefined }, storeId);
  };

  const changeOutputQuantity = (quantity: number | null) => {
    if (!bom) return;
    // Web drops the output when the produced quantity is emptied.
    if (quantity === null) {
      setOutputs([]);
      rescaleLines(undefined);
      return;
    }
    applyOutput({ quantity }, selectedStoreId);
  };

  const changeOutputRemarks = (remarks: string) => applyOutput({ remarks }, selectedStoreId);

  // ---------- Balances (web retrieveBalances) ----------
  const retrieveBalance = async (
    index: number,
    storeId: number,
    item: BomItem | BomAlternative
  ) => {
    // Online only: offline, the line keeps its store without a balance.
    if (!onlineManager.isOnline()) {
      onNotice(dictionary.offline.status.offline);
      return;
    }
    const request = (balanceRequests.current.get(index) ?? 0) + 1;
    balanceRequests.current.set(index, request);
    const bomAtStart = bomRequest.current;
    const endDate = getValues('end_date');
    const params: ProductStoreBalancesParams = {
      as_at: endDate ? endDate : dayjs().toISOString(),
      productId: item.product_id || item.product.id,
      storeIds: [storeId],
      costCenterId: workCenter.cost_center.id,
      measurement_unit_id: item.measurement_unit?.id ?? item.measurement_unit_id,
    };
    const isLatest = () =>
      bomRequest.current === bomAtStart && balanceRequests.current.get(index) === request;

    setRetrieving((current) => ({ ...current, [index]: true }));
    try {
      const balances = await queryClient.fetchQuery({
        queryKey: mfgKeys.productionBatches.storeBalances(organizationId, params),
        queryFn: () => productsApi.storeBalances(params),
        staleTime: 0,
      });
      if (!isLatest()) return;
      const balance = balances?.stock_balances?.[0]?.balance ?? 0;
      const unitCost = balances?.stock_balances?.[0]?.unit_cost ?? 0;
      const output = getValues('outputs')[0];
      const end = getValues('end_date');
      // WEB-QUIRK: the line takes every field of the item (or alternative) it consumes; mobile
      // keeps the remarks typed on the line.
      updateLine(index, (line) => ({
        ...line,
        ...item,
        remarks: line.remarks,
        product_id: item.product_id || item.product.id,
        measurement_unit_id: item.measurement_unit_id || item.measurement_unit?.id,
        store_id: storeId,
        available_balance: Number(balance).toFixed(6),
        unit_cost: unitCost,
        quantity: scaledQuantity(item.quantity, output),
        consumption_date: end ?? line.consumption_date,
      }));
    } catch (error) {
      if (isLatest()) onNotice(getErrorMessage(error, t.mobile.balanceFailed));
    } finally {
      if (isLatest()) setRetrieving((current) => ({ ...current, [index]: false }));
    }
  };

  // ---------- A BOM line (web InventoryInputsItemForm2) ----------
  const chooseProduct = (index: number, choice: BomChoice) => {
    if (!bom) return;
    setChoices((current) => ({ ...current, [index]: choice }));
    const item = chosenItem(bom, index, choice);
    const output = getValues('outputs')[0];
    const storeId = getValues('inventory_inputs')[index]?.store_id ?? null;
    updateLine(index, (line) => ({
      ...line,
      ...item,
      remarks: line.remarks,
      product_id: item.product_id || item.product.id,
      measurement_unit_id: item.measurement_unit_id || item.measurement_unit?.id,
      conversion_factor: item.conversion_factor,
      quantity: scaledQuantity(item.quantity, output),
      // The balance was the other product's; it is looked up again below.
      available_balance: null,
      unit_cost: null,
      store_id: storeId,
    }));
    if (storeId) void retrieveBalance(index, storeId, item);
  };

  const pickStore = (index: number, storeId: number | null) => {
    if (!bom) return;
    updateLine(index, (line) => ({ ...line, store_id: storeId }));
    if (storeId) void retrieveBalance(index, storeId, chosenItem(bom, index, choices[index]));
  };

  const changeUsedQuantity = (index: number, quantity: number | null) => {
    if (!bom) return;
    const item = chosenItem(bom, index, choices[index]);
    updateLine(index, (line) => ({
      ...line,
      ...item,
      remarks: line.remarks,
      product_id: item.product_id || item.product.id,
      measurement_unit_id: item.measurement_unit_id || item.measurement_unit?.id,
      quantity,
      store_id: line.store_id,
      available_balance: line.available_balance,
      unit_cost: line.unit_cost,
      consumption_date: line.consumption_date,
    }));
  };

  const changeRemarks = (index: number, remarks: string) =>
    updateLine(index, (line) => ({ ...line, remarks }));

  /** Web: a new end date dates every line. */
  const redateLines = (endDate: string | null) => {
    if (!endDate) return;
    setLines(getValues('inventory_inputs').map((line) => ({ ...line, consumption_date: endDate })));
  };

  return {
    bomId,
    bom,
    loading,
    choices,
    retrieving,
    selectedStoreId,
    pickBom,
    changeOutputStore,
    changeOutputQuantity,
    changeOutputRemarks,
    chooseProduct,
    pickStore,
    changeUsedQuantity,
    changeRemarks,
    redateLines,
  };
}

export type BomBatch = ReturnType<typeof useBomBatch>;
