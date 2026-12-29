// Port of live-repo production/batches/form/ProductionBatchesForm.jsx (manual input, also the
// edit form) and ProductionBatchesForm2.jsx ("Use BOM"), with their line forms, OtherExpenses and
// PBSummary.
// - Header: start date (not before the organization's recording start), end date (not before
//   the start; required to close, and always for "Use BOM"), remarks. "Use BOM" adds the BOM
//   picker and the batch's output under it.
// - Tabs: Inventory inputs, Other expenses, By-products, Outputs (manual only) and Summary, with
//   Previous / Next. Every tab stays mounted, as web's hidden boxes do.
// - Initiate saves the batch open (submit_type 'suspend'), Close closes it ('close'). The body is
//   web's: { id, work_center_id, start_date, end_date, remarks, submit_type, inventory_inputs
//   (the saved consumptions' items, then the new inputs), ledger_expenses, by_products, outputs }.
// - On success the form closes, `onNotice` shows the server's message, and the batches list and
//   the batch's details reload. Errors show in the form's snackbar; the header fields and the BOM
//   lines show the server's field errors.
// - `batch` may change while the form is open (the details reload after a saved consumption is
//   deleted): the consumptions are read from it on every render, while everything typed stays.
//
// Deviation (user decision, 2026-12-23): web warns about a line typed but not added, but its
// "Add and Submit" saves the batch without that line. Mobile asks every open line form (the add
// forms and rows being edited, in every tab); "Add and Submit" applies the ones holding input, add
// forms first and in tab order, stops at the first with errors (showing its tab), then saves once.
// Web's row "Done" and by-product "Add" also empty the add forms of every tab; mobile does not.

import { yupResolver } from '@hookform/resolvers/yup';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useRef, useState } from 'react';
import { type Resolver, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import type { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller';
import { Button, ProgressBar } from 'react-native-paper';
import { getErrorMessage, getFieldErrors } from '../../../../api/client';
import { productionBatchesApi } from '../../../../api/modules/manufacturing/productionBatches/services';
import type {
  BatchByProduct,
  BatchInventoryInput,
  BatchLedgerExpense,
  BatchOutput,
  ProductionBatchDetail,
  ProductionBatchPayload,
  ProductionBatchSubmitType,
  WorkCenter,
} from '../../../../api/modules/manufacturing/types';
import { useAuth } from '../../../../auth/AuthProvider';
import { applyServerErrors } from '../../../../auth/serverErrors';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import InlineAlert from '../../../../components/common/InlineAlert';
import { EmptyState, ErrorState } from '../../../../components/common/ScreenState';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { mfgKeys } from '../../manufacturingQueries';
import {
  bomOptionLabel,
  isUnavailableOffline,
  useBomOptions,
} from '../../shared/manufacturingReferenceQueries';
import {
  batchDefaultValues,
  type BatchFormValues,
  bomBatchSchema,
  buildBatchPayload,
  firstLineErrorMessage,
  type LineFormHandle,
  type LineListName,
  listErrorMessage,
  manualBatchSchema,
  savedConsumptionInputs,
  type TrackLineForm,
} from './batchForm';
import BomInputLines from './BomInputLines';
import BomOutputForm from './BomOutputForm';
import ByProductsItemForm from './ByProductsItemForm';
import ByProductsItemRow from './ByProductsItemRow';
import PickerField from './fields/PickerField';
import TabChips from './fields/TabChips';
import TextValueField from './fields/TextValueField';
import InventoryInputsTab from './InventoryInputsTab';
import OtherExpenses from './otherExpenses/OtherExpenses';
import OutputsItemForm from './OutputsItemForm';
import OutputsItemRow from './OutputsItemRow';
import PBSummary from './PBSummary';
import UnsavedLinesDialog from './UnsavedLinesDialog';
import { useBomBatch } from './useBomBatch';

const t = dictionary.manufacturing.batches;
const b = t.buttons;

export type ProductionBatchFormMode = 'manual' | 'bom';

export type ProductionBatchFormProps = {
  /** The work center of the page (web ProductionBatchesContext.activeWorkCenter). */
  workCenter: WorkCenter;
  /** The batch to edit, with its details (productionBatchesApi.show); only with mode 'manual'. */
  batch?: ProductionBatchDetail;
  /** 'manual': web ProductionBatchesForm. 'bom': web ProductionBatchesForm2 ("Use BOM"). */
  mode: ProductionBatchFormMode;
  onClose: () => void;
  /**
   * Shows the save message once the form has closed (web's snackbar outlives its dialog). Without
   * it the message is not shown.
   */
  onNotice?: (message: string) => void;
};

type TabKey = LineListName | 'summary';

const MANUAL_TABS: TabKey[] = ['inputs', 'expenses', 'byProducts', 'outputs', 'summary'];
const BOM_TABS: TabKey[] = ['inputs', 'expenses', 'byProducts', 'summary'];
const TAB_LABELS: Record<TabKey, string> = {
  inputs: t.tabs.inventoryInputs,
  expenses: t.tabs.otherExpenses,
  byProducts: t.tabs.byProducts,
  outputs: t.tabs.outputs,
  summary: t.tabs.summary,
};

const manualResolver = yupResolver(manualBatchSchema) as unknown as Resolver<BatchFormValues>;
const bomResolver = yupResolver(bomBatchSchema) as unknown as Resolver<BatchFormValues>;

// The header fields the server's errors can be shown on.
const HEADER_FIELDS = ['start_date', 'end_date', 'remarks'] as const;
const BOM_LINE_ERROR = /^inventory_inputs\.(\d+)\.(store_id|quantity)$/;

export default function ProductionBatchForm({
  workCenter,
  batch,
  mode,
  onClose,
  onNotice,
}: ProductionBatchFormProps) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const queryClient = useQueryClient();
  const isBom = mode === 'bom';
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);
  const [notice, setNotice] = useState('');

  // ---------- Form ----------
  // Set once: a reloaded `batch` changes only the saved consumptions shown and sent.
  const [defaults] = useState(() => batchDefaultValues(batch));
  const form = useForm<BatchFormValues>({
    defaultValues: defaults,
    resolver: isBom ? bomResolver : manualResolver,
  });
  const { control, getValues, setValue, setError, getFieldState, trigger, formState } = form;
  const errors = formState.errors;
  const [startDate, endDate, remarks, submitType, inputs, expenses, byProducts, outputs] = useWatch(
    {
      control,
      name: [
        'start_date',
        'end_date',
        'remarks',
        'submit_type',
        'inventory_inputs',
        'ledger_expenses',
        'by_products',
        'outputs',
      ],
    }
  );
  const productionDates = { start_date: startDate, end_date: endDate };

  // The batch's saved consumptions, from the latest `batch` (web inventoryConsumptions).
  const consumptions = isBom ? [] : (batch?.inventory_consumptions ?? []);
  const savedInputs = isBom ? [] : savedConsumptionInputs(batch);

  // ---------- "Use BOM" ----------
  const bomOptionsQuery = useBomOptions({ enabled: isBom });
  const bomBatch = useBomBatch({ form, workCenter, onNotice: setNotice });

  // ---------- Tabs ----------
  const tabs = isBom ? BOM_TABS : MANUAL_TABS;
  const [activeTab, setActiveTab] = useState(0);
  const tabKey = tabs[activeTab];

  // ---------- Lists ----------
  const change = { shouldDirty: true } as const;
  const setInputs = (next: BatchInventoryInput[]) => setValue('inventory_inputs', next, change);
  const setExpenses = (next: BatchLedgerExpense[]) => setValue('ledger_expenses', next, change);
  const setByProducts = (next: BatchByProduct[]) => setValue('by_products', next, change);
  // Web validates the outputs on every change.
  const setOutputs = (next: BatchOutput[]) =>
    setValue('outputs', next, { shouldDirty: true, shouldValidate: true });

  // ---------- Line forms (web submitItemForm / setIsDirty) ----------
  // Every open line form, by `${list}:add` or `${list}:edit-${index}`.
  const lineForms = useRef(new Map<string, LineFormHandle>());
  const trackForm: TrackLineForm = (key, handle) => {
    if (handle) lineForms.current.set(key, handle);
    else lineForms.current.delete(key);
  };
  // Bumped by "Submit without add": the add forms start empty again (web clearFormKey).
  const [clearFormKey, setClearFormKey] = useState(0);

  const hasUnaddedLines = () => [...lineForms.current.values()].some((handle) => handle.isDirty());

  const applyUnaddedLines = async () => {
    const order = (key: string) => {
      const [list, which] = key.split(':');
      const position = which === 'add' ? -1 : Number(which.slice('edit-'.length));
      return tabs.indexOf(list as TabKey) * 10000 + position;
    };
    const unadded = [...lineForms.current.entries()]
      .filter(([, handle]) => handle.isDirty())
      .sort(([a], [b]) => order(a) - order(b));
    for (const [key, handle] of unadded) {
      // One after another: each applies to the lists the previous ones left.
      if (!(await handle.submit())) {
        setActiveTab(Math.max(0, tabs.indexOf(key.split(':')[0] as TabKey)));
        return false;
      }
    }
    return true;
  };

  // ---------- Save (web addProduction / updateProduction) ----------
  const saveMutation = useMutation({
    mutationFn: (payload: ProductionBatchPayload) =>
      batch
        ? productionBatchesApi.update({ ...payload, id: batch.id })
        : productionBatchesApi.add(payload),
    onSuccess: (data) => {
      // Web ['productionBatches']: every work center's list; mobile also the batch's details.
      void queryClient.invalidateQueries({
        queryKey: mfgKeys.productionBatches.list(organizationId),
      });
      if (batch) {
        void queryClient.invalidateQueries({
          queryKey: mfgKeys.productionBatches.detail(organizationId, batch.id),
        });
      }
      onNotice?.(data?.message || t.mobile.saved);
      onClose();
    },
    onError: (error) => {
      applyServerErrors(error, setError, HEADER_FIELDS);
      if (isBom) {
        for (const [path, message] of Object.entries(getFieldErrors(error))) {
          const match = BOM_LINE_ERROR.exec(path);
          if (match) {
            const field = match[2] as 'store_id' | 'quantity';
            setError(`inventory_inputs.${Number(match[1])}.${field}`, {
              type: 'server',
              message,
            });
          }
        }
      }
      setNotice(getErrorMessage(error, t.mobile.saveFailed));
    },
  });
  const saving = saveMutation.isPending;

  // Errors show in the header (web keeps it in view) and, for "Use BOM", on the BOM lines.
  const showErrors = () => {
    if (isBom && getFieldState('inventory_inputs').error) setActiveTab(0);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  // Web handleSubmit(saveMutation.mutate): check the batch, then send it.
  const save = async () => {
    if (!(await trigger())) {
      showErrors();
      return;
    }
    await saveMutation
      .mutateAsync(
        buildBatchPayload({
          values: getValues(),
          batch,
          workCenter,
          savedInputs: isBom ? [] : savedConsumptionInputs(batch),
        })
      )
      // The mutation's onError shows the failure.
      .catch(() => undefined);
  };

  // One press at a time, until its checks, its lines and the save are done.
  const busy = useRef(false);
  const run = async (task: () => Promise<void>) => {
    if (busy.current || saving) return;
    busy.current = true;
    try {
      await task();
    } finally {
      busy.current = false;
    }
  };

  const [warningOpen, setWarningOpen] = useState(false);

  // Web Initiate / Close: the submit type, then the "Unsaved Changes" warning or the save.
  // "Use BOM" checks the batch before the warning, the manual form after it, as on web.
  const requestSubmit = (type: ProductionBatchSubmitType) =>
    run(async () => {
      setValue('submit_type', type);
      if (isBom && !(await trigger())) {
        showErrors();
        return;
      }
      if (hasUnaddedLines()) {
        setWarningOpen(true);
        return;
      }
      await save();
    });

  const addAndSubmit = () =>
    run(async () => {
      setWarningOpen(false);
      if (await applyUnaddedLines()) await save();
    });

  // Web handleConfirmSubmitWithoutAdd: save what is listed; the add forms start empty again.
  const submitWithoutAdd = () =>
    run(async () => {
      setWarningOpen(false);
      setClearFormKey((key) => key + 1);
      await save();
    });

  // ---------- Render ----------
  const title = batch ? format(t.titles.edit, { batchNo: batch.batchNo }) : t.titles.new;

  // Web shows a skeleton until the BOMs are listed.
  if (isBom && !bomOptionsQuery.data) {
    const failed = !bomOptionsQuery.isFetching && bomOptionsQuery.isError;
    const unavailable = isUnavailableOffline(bomOptionsQuery);
    return (
      <FullScreenDialog
        title={title}
        closeLabel={dictionary.tooltips.close}
        onDismiss={onClose}
        loading={!failed && !unavailable}
      >
        {failed ? (
          <ErrorState
            error={bomOptionsQuery.error}
            onRetry={() => void bomOptionsQuery.refetch()}
          />
        ) : unavailable ? (
          <EmptyState message={dictionary.offline.notAvailableOffline} />
        ) : null}
      </FullScreenDialog>
    );
  }

  const outputsMessage = listErrorMessage(errors.outputs);
  const outputLineMessage = firstLineErrorMessage(errors.outputs);
  const allInputs = [...savedInputs, ...(inputs ?? [])];

  const footer = (
    <>
      <Button contentStyle={styles.button} onPress={onClose}>
        {b.cancel}
      </Button>
      {activeTab > 0 ? (
        <Button
          mode="outlined"
          icon="chevron-left"
          contentStyle={styles.button}
          onPress={() => setActiveTab((tab) => tab - 1)}
        >
          {b.previous}
        </Button>
      ) : null}
      {activeTab < tabs.length - 1 ? (
        <Button
          mode="outlined"
          icon="chevron-right"
          contentStyle={[styles.button, styles.iconAfter]}
          onPress={() => setActiveTab((tab) => tab + 1)}
        >
          {b.next}
        </Button>
      ) : null}
      <Button
        mode="contained"
        loading={saving}
        disabled={saving}
        contentStyle={styles.button}
        onPress={() => void requestSubmit('suspend')}
      >
        {b.initiate}
      </Button>
      <Button
        mode="contained"
        buttonColor={palette.success}
        loading={saving}
        disabled={saving}
        contentStyle={styles.button}
        onPress={() => void requestSubmit('close')}
      >
        {b.close}
      </Button>
    </>
  );

  return (
    <FullScreenDialog
      title={title}
      closeLabel={dictionary.tooltips.close}
      onDismiss={onClose}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      scrollRef={scrollRef}
      header={
        <View style={[styles.tabs, { borderColor: palette.divider }]}>
          <TabChips
            tabs={tabs.map((key) => TAB_LABELS[key])}
            active={activeTab}
            onChange={setActiveTab}
          />
        </View>
      }
      footer={footer}
    >
      {/* ---------- Header (web DialogTitle) ---------- */}
      <DateTimeInput
        label={t.labels.startDate}
        value={startDate}
        minDate={organization?.recording_start_date ?? null}
        error={errors.start_date?.message}
        onChange={(next) =>
          setValue('start_date', next, { shouldDirty: true, shouldValidate: true })
        }
      />
      <DateTimeInput
        label={t.labels.endDate}
        value={endDate}
        minDate={startDate}
        error={errors.end_date?.message}
        onChange={(next) => {
          setValue('end_date', next, { shouldDirty: true, shouldValidate: true });
          if (isBom) bomBatch.redateLines(next);
        }}
      />
      {isBom ? (
        <PickerField
          label={t.mobile.bom}
          options={(bomOptionsQuery.data ?? []).map((option) => ({
            value: String(option.id),
            label: bomOptionLabel(option),
          }))}
          value={bomBatch.bomId ? String(bomBatch.bomId) : ''}
          clearable
          onChange={(option) => void bomBatch.pickBom(option ? Number(option.value) : null)}
        />
      ) : null}
      <TextValueField
        label={t.labels.remarks}
        value={remarks}
        error={errors.remarks?.message}
        onChange={(text) => setValue('remarks', text, { shouldDirty: true })}
      />
      {/* Web: LinearProgress while the picked BOM loads, then its output. */}
      {isBom && bomBatch.loading ? <ProgressBar indeterminate color={palette.primary} /> : null}
      {isBom && !bomBatch.loading && bomBatch.bom ? (
        <BomOutputForm
          bom={bomBatch.bom}
          output={outputs?.[0]}
          selectedStoreId={bomBatch.selectedStoreId}
          submitType={submitType}
          workCenter={workCenter}
          onStoreChange={bomBatch.changeOutputStore}
          onQuantityChange={bomBatch.changeOutputQuantity}
          onRemarksChange={bomBatch.changeOutputRemarks}
        />
      ) : null}

      {/* Web's two alerts: the outputs' own rule, then an output line's error. */}
      {outputsMessage ? <InlineAlert severity="error">{outputsMessage}</InlineAlert> : null}
      {/* Deviation: web shows only the first output's value percentage error, so another field's
          error (an edited output the server sent without a unit, say) stops the save unseen;
          mobile shows the first error of any output. */}
      {outputLineMessage ? (
        <InlineAlert severity="error">
          {format(t.mobile.outputError, { message: outputLineMessage })}
        </InlineAlert>
      ) : null}

      {/* ---------- Inventory inputs ---------- */}
      <View style={tabKey === 'inputs' ? styles.tab : styles.hidden}>
        {isBom ? (
          <BomInputLines
            bom={bomBatch.bom}
            loading={bomBatch.loading}
            lines={inputs ?? []}
            output={outputs?.[0]}
            choices={bomBatch.choices}
            retrieving={bomBatch.retrieving}
            errors={errors.inventory_inputs}
            workCenter={workCenter}
            onChooseProduct={bomBatch.chooseProduct}
            onPickStore={bomBatch.pickStore}
            onUsedQuantityChange={bomBatch.changeUsedQuantity}
            onRemarksChange={bomBatch.changeRemarks}
          />
        ) : (
          <InventoryInputsTab
            workCenter={workCenter}
            productionDates={productionDates}
            lines={inputs ?? []}
            getLines={() => getValues('inventory_inputs')}
            onLinesChange={setInputs}
            consumptions={consumptions}
            trackForm={trackForm}
            clearFormKey={clearFormKey}
            onNotice={setNotice}
          />
        )}
      </View>

      {/* ---------- Other expenses ---------- */}
      <View style={tabKey === 'expenses' ? styles.tab : styles.hidden}>
        <OtherExpenses
          workCenter={workCenter}
          productionDates={productionDates}
          lines={expenses ?? []}
          getLines={() => getValues('ledger_expenses')}
          onLinesChange={setExpenses}
          trackForm={trackForm}
          clearFormKey={clearFormKey}
          onNotice={setNotice}
        />
      </View>

      {/* ---------- By-products ---------- */}
      <View style={tabKey === 'byProducts' ? styles.tab : styles.hidden}>
        <ByProductsItemForm
          key={clearFormKey}
          index={-1}
          workCenter={workCenter}
          getLines={() => getValues('by_products')}
          onSave={(line) => setByProducts([...getValues('by_products'), line])}
          ref={(handle) => trackForm('byProducts:add', handle)}
        />
        {(byProducts ?? []).map((line, index) => (
          <ByProductsItemRow
            // Web keys the rows by position too.
            key={index}
            item={line}
            index={index}
            workCenter={workCenter}
            getLines={() => getValues('by_products')}
            trackForm={trackForm}
            onReplace={(next, position) =>
              setByProducts(
                getValues('by_products').map((current, i) => (i === position ? next : current))
              )
            }
            onRemove={(position) =>
              setByProducts(getValues('by_products').filter((_, i) => i !== position))
            }
          />
        ))}
      </View>

      {/* ---------- Outputs (manual form) ---------- */}
      {!isBom ? (
        <View style={tabKey === 'outputs' ? styles.tab : styles.hidden}>
          <OutputsItemForm
            key={clearFormKey}
            index={-1}
            workCenter={workCenter}
            getLines={() => getValues('outputs')}
            onSave={(line) => setOutputs([...getValues('outputs'), line])}
            ref={(handle) => trackForm('outputs:add', handle)}
          />
          {(outputs ?? []).map((line, index) => (
            <OutputsItemRow
              // Web keys the rows by position too.
              key={index}
              item={line}
              index={index}
              workCenter={workCenter}
              getLines={() => getValues('outputs')}
              trackForm={trackForm}
              onReplace={(next, position) =>
                setOutputs(
                  getValues('outputs').map((current, i) => (i === position ? next : current))
                )
              }
              onRemove={(position) =>
                setOutputs(getValues('outputs').filter((_, i) => i !== position))
              }
            />
          ))}
        </View>
      ) : null}

      {/* ---------- Summary ---------- */}
      <View style={tabKey === 'summary' ? styles.tab : styles.hidden}>
        <PBSummary
          inputs={allInputs}
          expenses={expenses ?? []}
          byProducts={byProducts ?? []}
          outputs={outputs ?? []}
        />
      </View>

      <UnsavedLinesDialog
        visible={warningOpen}
        onAddAndSubmit={() => void addAndSubmit()}
        onSubmitWithoutAdd={() => void submitWithoutAdd()}
        onDismiss={() => setWarningOpen(false)}
      />
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  tabs: { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1 },
  tab: { gap: 10, paddingTop: 4 },
  hidden: { display: 'none' },
  button: { minHeight: 44 },
  iconAfter: { flexDirection: 'row-reverse' },
});
