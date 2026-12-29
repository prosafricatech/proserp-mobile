// Port of live-repo bioProduction/rounds/RoundForm.tsx: a new or corrected daily record entered
// against batches (feeding, mortality, weighing, cost, harvest, produce), the way a payment is:
// the details of the record, then a line for each unit (pick it, type the values, add it), the
// added lines listed with a total, and Save. For feeding, the stock the store holds for the farm
// is shown and every quantity is held to it. A cost can be spread over the open batches, which
// fills the lines. The server records each line against its batch with the batch page's rules,
// or refuses the whole record and says which lines to fix.
//
// Like the other mobile forms it renders its own full-screen dialog: render it only while open;
// it closes through onClose and reports the saved message (with the payment number of a paid cost
// record) through onNotice. `item` loads that saved record for correction
// (bioKeys.rounds.editDetail). Web reads the farm from FarmFirstPage's context (BioFarmProvider in
// EditInputRecordDialog); contexts do not reach Paper portals, so mobile takes it as `farm`. The
// batch page's EditInputRecordDialog opens it with mode 'feeding' and the input's daily record id.
//
// Offline (Hatua 12, user decision 2026-12-23): a new weight-sample record goes through the
// outbox, so it is kept on the device when there is no network and sent later. `outboxItem`
// opens such a kept record that the server refused, to be fixed and saved again in its place.
// Every other record, and every correction, is saved online only, as on web.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Dialog, IconButton, Portal, ProgressBar, Switch, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { roundRequests, roundsApi } from '../../../api/modules/bioProduction/rounds/services';
import {
  BIO_WIP_LEDGER_ID,
  type BatchRoundMode,
  type BioFarm,
  type BioInputType,
  type CostRoundPayload,
  type FeedingRoundPayload,
  type HarvestRoundPayload,
  type MortalityRoundPayload,
  type ProduceRoundPayload,
  type RoundBatchRow,
  type RoundDraftLine,
  type RoundLine,
  type RoundRecord,
  type RoundSaved,
  type WeighingRoundPayload,
} from '../../../api/modules/bioProduction/types';
import type {
  ProductOption,
  UnitOption,
} from '../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { EmptyState, ErrorState } from '../../../components/common/ScreenState';
import LedgerSelect from '../../../components/form/LedgerSelect';
import OfflineDataNotice from '../../../components/offline/OfflineDataNotice';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary, format } from '../../../i18n';
import { useIsOnline } from '../../../lib/offline/connectivity';
import { outbox, type OutboxItem } from '../../../lib/offline/outbox';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useProductOptions } from '../../procurement/shared/useProcurementOptions';
import { ProductPicker, StorePicker } from '../shared/BioPickers';
import { bioKeys } from '../bioQueries';
import BioMultiSelect from '../shared/BioMultiSelect';
import BioSelect from '../shared/BioSelect';
import {
  isUnavailableOffline,
  useBioFarmUnits,
  useBioRoundBatches,
  useBioUnitGroupOptions,
} from '../shared/bioReferenceQueries';
import { nowStamp } from '../shared/dateTime';
import InfoHint from '../shared/InfoHint';
import NumberField from '../shared/NumberField';
import { useAvailableStock } from '../shared/useAvailableStock';
import { categoryIds } from '../shared/useFarmCategories';
import { unitGroupOptions } from '../shared/useUnitGroups';
import WeightCheckHint from '../shared/WeightCheckHint';
import { fromGrams, normalizeUnit, toGrams, withUnit } from '../shared/weightUnit';
import LineList, { Strong, type LineColumn } from './LineList';
import PlainField from './PlainField';
import RecordDateField from './RecordDateField';
import RoundNotice from './RoundNotice';
import { figure, money } from './roundFormat';
import {
  outboxSummary,
  refusedFields,
  refusedLines,
  ROUND_OUTBOX_KINDS,
  roundSaveKeys,
  savedMessage,
  type SaveResult,
} from './roundSaves';

const text = dictionary.bioProduction.rounds;
const common = dictionary.bioProduction.common;
const inputTypes = dictionary.bioProduction.batches.inputTypes;
const pendingSync = dictionary.offline.pendingSync;
const masters = dictionary.masters.common;

const STAMP = 'YYYY-MM-DD HH:mm:ss';
const EPSILON = 1e-9;
const INPUT_TYPES: BioInputType[] = ['feed', 'medication', 'other'];
const SPREAD_BASES = ['equal', 'animals', 'biomass', 'feed'] as const;
const PAY_FROM_GROUPS = [
  'Current Assets',
  'Current Liabilities',
  'Cash and Cash Equivalents',
  'Banks',
  'Accounts Payable',
  'Accounts Receivable',
];
const EXPENSES = ['Expenses'];
const NOT_WIP = [BIO_WIP_LEDGER_ID];
const NO_BATCHES: RoundBatchRow[] = [];

const filled = (value?: string) => value !== undefined && value.trim() !== '';
const positive = (value?: string) => filled(value) && Number(value) > 0;
const whole = (value?: string) => positive(value) && Number.isInteger(Number(value));

type Values = Pick<
  RoundDraftLine,
  'quantity' | 'cause' | 'sample_size' | 'average_weight_g' | 'rate' | 'product_quantity'
>;

type Draft = Values & { batchId: number | '' };

const emptyDraft: Draft = {
  batchId: '',
  quantity: '',
  cause: '',
  sample_size: '',
  average_weight_g: '',
  rate: '',
  product_quantity: '',
};

type Unit = UnitOption & { name?: string };

const unitLabel = (unit: Unit) => unit.symbol ?? unit.name ?? unit.unit_symbol ?? '';

/** A batch's stage and how many are alive, e.g. "Grow-out · 1,200 alive". */
const standing = (row: RoundBatchRow) => {
  const alive = `${row.current_quantity.toLocaleString()} ${text.labels.alive.toLowerCase()}`;

  return `${row.stage?.name ?? ''} · ${alive}`;
};

/** The key the server names the record's date with, for its field errors. */
const DATE_KEYS: Record<BatchRoundMode, string> = {
  feeding: 'event_date',
  mortality: 'event_date',
  weighing: 'sample_date',
  cost: 'expense_date',
  harvest: 'harvest_date',
  produce: 'collection_date',
};

/** A batch no longer offered (closed, or not on this device): what the saved line says of it. */
const fallbackRow = (
  batchId: number,
  batchNo: string,
  unit: RoundLine['unit'],
  stage: RoundLine['stage'],
  weightUnit?: 'g' | 'kg'
): RoundBatchRow => ({
  batch_id: batchId,
  batchNo,
  unit: { id: unit?.id ?? 0, name: unit?.name ?? '', type: '' },
  stage,
  current_quantity: 0,
  species: { name: '', count_label: '', weight_unit: weightUnit },
});

/** The lines of the record being edited, as the form holds them (web's load effect). */
const recordLines = (record: RoundRecord, batches: RoundBatchRow[]): RoundDraftLine[] =>
  (record.lines ?? []).map((line) => {
    const row =
      batches.find((batch) => batch.batch_id === line.batch_id) ??
      fallbackRow(line.batch_id, line.batchNo, line.unit, line.stage, line.weight_unit);

    return {
      row,
      quantity: line.quantity != null ? String(line.quantity) : '',
      cause: line.cause && line.cause !== record.cause ? line.cause : '',
      sample_size: line.sample_size != null ? String(line.sample_size) : '',
      average_weight_g:
        line.average_weight_g != null
          ? String(
              fromGrams(Number(line.average_weight_g), row.species.weight_unit ?? line.weight_unit)
            )
          : '',
      rate:
        line.rate != null && Number(line.rate) !== Number(record.rate)
          ? String(Number(line.rate))
          : '',
      product_quantity: line.product_quantity != null ? String(Number(line.product_quantity)) : '',
    };
  });

/** The lines of a weight-sample record kept on the device, from the request it was saved with. */
const keptLines = (body: WeighingRoundPayload, batches: RoundBatchRow[]): RoundDraftLine[] =>
  body.entries.map((entry) => {
    const row =
      batches.find((batch) => batch.batch_id === entry.batch_id) ??
      fallbackRow(entry.batch_id, `#${entry.batch_id}`, null, null);

    return {
      row,
      sample_size: String(entry.sample_size),
      average_weight_g: String(fromGrams(entry.average_weight_g, row.species.weight_unit)),
    };
  });

/** The refusals a kept record came back with, by batch. */
const keptRowErrors = (item?: OutboxItem | null): Record<number, string> =>
  Object.fromEntries(
    (item?.error?.rowErrors ?? [])
      .filter((row) => row.batch_id != null)
      .map((row) => [Number(row.batch_id), row.message])
  );

export type RoundFormProps = {
  mode: BatchRoundMode;
  farm: BioFarm;
  /** A saved record to correct; the list passes the record, so its number titles the form. */
  item?: { id: number; recordNo?: string } | null;
  /**
   * A weight-sample record kept on the device that the server refused (the pending-sync
   * screen's "Fix"): the form opens with what was saved, and saving replaces the kept record.
   */
  outboxItem?: OutboxItem | null;
  onClose: () => void;
  onNotice: (message: string) => void;
};

/**
 * Web's wrapper: a saved record is loaded with its lines (and its product, as the pickers know
 * it) before it can be edited.
 */
export default function RoundForm({
  mode,
  farm,
  item,
  outboxItem,
  onClose,
  onNotice,
}: RoundFormProps) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const editing = !!item?.id;
  // Only feeding, harvest and produce pick a product; the weight form stays usable offline.
  const pickProduct = mode === 'feeding' || mode === 'harvest' || mode === 'produce';
  const products = useProductOptions(editing && pickProduct);

  const recordQuery = useQuery({
    queryKey: bioKeys.rounds.editDetail(organizationId, item?.id),
    queryFn: () => roundsApi.get(item!.id),
    enabled: editing && organizationId != null,
    gcTime: 0,
  });
  const record = recordQuery.data;

  if (!editing) {
    return (
      <RoundFormBody
        mode={mode}
        farm={farm}
        record={null}
        savedProduct={null}
        outboxItem={mode === 'weighing' ? (outboxItem ?? null) : null}
        onClose={onClose}
        onNotice={onNotice}
      />
    );
  }

  if (record && !(pickProduct && products.isLoading)) {
    const savedProduct = record.product
      ? (products.data?.find((option) => option.id === record.product!.id) ?? null)
      : null;

    return (
      <RoundFormBody
        mode={mode}
        farm={farm}
        record={record}
        savedProduct={savedProduct}
        outboxItem={null}
        onClose={onClose}
        onNotice={onNotice}
      />
    );
  }

  const unavailable = isUnavailableOffline(recordQuery);

  // Web shows a progress bar until the record is loaded.
  return (
    <FullScreenDialog
      title={item?.recordNo ? format(text.edit[mode], { recordNo: item.recordNo }) : common.edit}
      closeLabel={dictionary.tooltips.close}
      onDismiss={onClose}
      loading={!unavailable && !recordQuery.isError}
    >
      {unavailable ? <EmptyState message={dictionary.offline.notAvailableOffline} /> : null}
      {recordQuery.isError ? (
        <ErrorState error={recordQuery.error} onRetry={() => recordQuery.refetch()} />
      ) : null}
    </FullScreenDialog>
  );
}

type BodyProps = {
  mode: BatchRoundMode;
  farm: BioFarm;
  record: RoundRecord | null;
  savedProduct: ProductOption | null;
  outboxItem: OutboxItem | null;
  onClose: () => void;
  onNotice: (message: string) => void;
};

function RoundFormBody({
  mode,
  farm,
  record,
  savedProduct,
  outboxItem,
  onClose,
  onNotice,
}: BodyProps) {
  const editing = !!record;
  const { palette, isDark } = useAppTheme();
  const queryClient = useQueryClient();
  const online = useIsOnline();
  const { authOrganization, checkOrganizationPermission, organizationHasSubscribed } = useAuth();
  const organizationId = authOrganization?.organization.id;
  // Paying as the record is saved is posting a payment, so it is offered only to people who may
  // post one.
  const canPay =
    mode === 'cost' &&
    organizationHasSubscribed(MODULES.ACCOUNTS_AND_FINANCE) &&
    checkOrganizationPermission([
      PERMISSIONS.ACCOUNTS_TRANSACTIONS_CREATE,
      PERMISSIONS.PAYMENTS_CREATE,
    ]);
  const farmId = farm.id;
  // A kept weight-sample record being fixed: what it was saved with.
  const kept = outboxItem ? (outboxItem.request.data as WeighingRoundPayload) : null;
  const usesProduct = mode === 'harvest' || mode === 'produce';

  // ---- The record's details ----
  const [date, setDate] = useState(() =>
    record ? dayjs(record.record_date).format(STAMP) : (kept?.sample_date ?? nowStamp())
  );
  const [type, setType] = useState<string | number>(record?.input_type ?? 'feed');
  const [reason, setReason] = useState(record?.reason ?? '');
  const [storeId, setStoreId] = useState<number | null>(record?.store?.id ?? null);
  const [product, setProduct] = useState<ProductOption | null>(savedProduct);
  const [measurementUnitId, setMeasurementUnitId] = useState<string | number>(
    record?.measurement_unit?.id ?? ''
  );
  const [causeForAll, setCauseForAll] = useState(record?.cause ?? '');
  const [ledger, setLedger] = useState<{ id: number; name: string } | null>(record?.ledger ?? null);
  const [payNow, setPayNow] = useState(!!record?.payment);
  const [payFrom, setPayFrom] = useState<{ id: number; name: string } | null>(
    record?.payment?.credit_ledger ?? null
  );
  const [paymentReference, setPaymentReference] = useState(record?.payment?.reference ?? '');
  const [rate, setRate] = useState(record?.rate != null ? String(Number(record.rate)) : '');

  // A cost line is usually for one of something, so that is what a new line starts with.
  const freshDraft = (): Draft => ({ ...emptyDraft, quantity: mode === 'cost' ? '1' : '' });

  // ---- Spreading a cost over the open batches (fills the lines below) ----
  const [spreadAmount, setSpreadAmount] = useState('');
  const [spreadGroup, setSpreadGroup] = useState<(string | number)[]>([]);
  const [spreadUnits, setSpreadUnits] = useState<(string | number)[]>([]);
  const [spreadBasis, setSpreadBasis] = useState<string | number>('equal');
  const [spreadDays, setSpreadDays] = useState('30');
  const spreadGroups = useBioUnitGroupOptions(mode === 'cost' ? farmId : null);
  const spreadUnitList = useBioFarmUnits(mode === 'cost' ? farmId : null);

  // ---- The lines ----
  const [items, setItems] = useState<RoundDraftLine[]>([]);
  const [draft, setDraft] = useState<Draft>(freshDraft);
  const [rowErrors, setRowErrors] = useState<Record<number, string>>(() =>
    keptRowErrors(outboxItem)
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>(
    () => outboxItem?.error?.fieldErrors ?? {}
  );
  const [showWarning, setShowWarning] = useState(false);
  const [loadedLines, setLoadedLines] = useState(!record && !kept);
  const [notice, setNotice] = useState('');
  // One save at a time: a second tap while the first is on its way does nothing.
  const saving = useRef(false);

  // ---- Open batches ----
  // Produce is offered only the batches in a bearer stage; a product only the batches whose
  // species yields it.
  const batchesQuery = useBioRoundBatches(
    farmId,
    mode === 'produce' ? 'produce' : 'all',
    usesProduct ? (product?.id ?? null) : null,
    { gcTime: editing ? 0 : undefined }
  );
  const openBatches = batchesQuery.data ?? NO_BATCHES;
  const isFetching = batchesQuery.isFetching;

  // The deaths this record already counted are alive again once it is re-posted, so they are
  // available to it.
  const batches = useMemo(
    () =>
      mode === 'mortality' && record
        ? openBatches.map((row) => ({
            ...row,
            current_quantity:
              row.current_quantity +
              Number(record.lines?.find((line) => line.batch_id === row.batch_id)?.quantity ?? 0),
          }))
        : openBatches,
    [openBatches, record, mode]
  );

  // The lines of the record being edited (or of the kept record being fixed) become the lines of
  // the form once the open batches are known (web does this in an effect).
  if (!loadedLines && !isFetching && (record || kept)) {
    setLoadedLines(true);
    setItems(record ? recordLines(record, batches) : keptLines(kept!, batches));
  }

  // ---- Product, unit and stock (feeding) ----
  const productUnits: Unit[] = product
    ? [product.primary_unit, ...(product.secondary_units ?? [])].filter(
        (unit): unit is Unit => !!unit
      )
    : [];
  const chosenUnit = productUnits.find((unit) => unit.id === measurementUnitId);
  const unitSymbol = chosenUnit?.symbol ?? chosenUnit?.unit_symbol ?? '';
  const headerReady =
    !!date &&
    (mode !== 'feeding' || (!!type && !!storeId && !!product && !!measurementUnitId)) &&
    (mode !== 'cost' || (!!ledger && Number(rate) > 0 && (!payNow || !!payFrom))) &&
    (!usesProduct || (!!product && !!storeId));

  // Stock held for this farm's cost center, as the sales form reads it.
  const stock = useAvailableStock({
    productId: mode === 'feeding' ? product?.id : null,
    storeId,
    costCenterId: farm.cost_center_id ?? farm.cost_center?.id,
    unitId: measurementUnitId,
    date,
  });
  const usedByLines = items.reduce((sum, line) => sum + Number(line.quantity ?? 0), 0);
  // What the saved record took from the store is given back when it is re-posted, as long as it
  // is the same stock.
  const sameStock =
    !!record &&
    record.product?.id === product?.id &&
    record.store?.id === storeId &&
    record.measurement_unit?.id === measurementUnitId;
  const credit = sameStock ? Number(record?.total_quantity ?? 0) : 0;
  const remaining = stock.usable == null ? null : stock.usable + credit - usedByLines;
  const stockWord = (value: number) => `${figure(value)}${unitSymbol ? ` ${unitSymbol}` : ''}`;

  /** Whether the values for a batch are complete, and if something typed is wrong, what. */
  const assess = (row: RoundBatchRow, values: Values): { complete: boolean; issue?: string } => {
    if (mode === 'weighing') {
      const touched = filled(values.sample_size) || filled(values.average_weight_g);
      if (!touched) return { complete: false };
      if (!whole(values.sample_size) || !positive(values.average_weight_g)) {
        return { complete: false, issue: text.messages.needBoth };
      }
      if (Number(values.sample_size) > row.current_quantity) {
        return { complete: false, issue: text.messages.overLive };
      }

      return { complete: true };
    }

    if (mode === 'harvest') {
      if (!filled(values.quantity) && !filled(values.product_quantity)) return { complete: false };
      if (!whole(values.quantity) || !positive(values.product_quantity)) {
        return { complete: false, issue: text.messages.needBothHarvest };
      }
      if (Number(values.quantity) > row.current_quantity) {
        return { complete: false, issue: text.messages.overLive };
      }

      return { complete: true };
    }

    if (!filled(values.quantity)) return { complete: false };
    if (!positive(values.quantity)) {
      return {
        complete: false,
        issue:
          mode === 'cost' || mode === 'produce'
            ? text.messages.needPositive
            : text.messages.needWholeNumber,
      };
    }
    if (mode === 'cost' && filled(values.rate) && !positive(values.rate)) {
      return { complete: false, issue: text.messages.needPositive };
    }
    if (mode === 'mortality') {
      if (!whole(values.quantity)) return { complete: false, issue: text.messages.needWholeNumber };
      if (Number(values.quantity) > row.current_quantity) {
        return { complete: false, issue: text.messages.overLive };
      }
    }
    if (mode === 'feeding' && remaining != null && Number(values.quantity) > remaining + EPSILON) {
      return {
        complete: false,
        issue:
          stock.usable === 0
            ? text.messages.noStock
            : format(text.messages.exceedsStock, {
                remaining: figure(Math.max(0, remaining)),
                unit: unitSymbol,
              }),
      };
    }

    return { complete: true };
  };

  const draftRow = batches.find((row) => row.batch_id === draft.batchId);
  const draftState = draftRow ? assess(draftRow, draft) : { complete: false, issue: undefined };
  const draftDirty =
    draft.batchId !== '' ||
    (mode !== 'cost' && filled(draft.quantity)) ||
    filled(draft.product_quantity) ||
    filled(draft.sample_size) ||
    filled(draft.average_weight_g);

  // ---- Spread ----
  const spread = useMutation({
    mutationFn: () =>
      roundsApi.spreadCost({
        farm_id: farmId,
        unit_group_ids: spreadGroup.map(Number),
        unit_ids: spreadUnits.map(Number),
        expense_date: date,
        amount: Number(spreadAmount),
        basis: spreadBasis as (typeof SPREAD_BASES)[number],
        feed_days: spreadBasis === 'feed' ? Number(spreadDays) || 30 : null,
      }),
    onSuccess: (data) => {
      // Every share is one line of one, at its own amount: the sheet is then saved like any cost
      // record, and any line can be changed first.
      const lines = data.rows.flatMap((share) => {
        const row = batches.find((batch) => batch.batch_id === share.batch_id);

        return row ? [{ row, quantity: '1', rate: String(share.amount) }] : [];
      });
      setItems(lines);
      setDraft(freshDraft());
      setRowErrors({});
      if (!rate) setRate(String(data.total));
      setNotice(format(text.spread.filled, { count: lines.length, total: money(data.total) }));
    },
    onError: (error) => setNotice(getErrorMessage(error, masters.failed)),
  });

  // ---- Lines ----
  const addLine = (): RoundDraftLine[] | null => {
    if (!draftRow || !draftState.complete) return null;
    const next = [
      ...items,
      {
        row: draftRow,
        quantity: draft.quantity,
        cause: draft.cause,
        sample_size: draft.sample_size,
        average_weight_g: draft.average_weight_g,
        rate: draft.rate,
        product_quantity: draft.product_quantity,
      },
    ];
    setItems(next);
    setDraft(freshDraft());

    return next;
  };

  const editLine = (index: number) => {
    const line = items[index];
    setItems(items.filter((_, i) => i !== index));
    setDraft({
      batchId: line.row.batch_id,
      quantity: line.quantity ?? '',
      cause: line.cause ?? '',
      sample_size: line.sample_size ?? '',
      average_weight_g: line.average_weight_g ?? '',
      rate: line.rate ?? '',
      product_quantity: line.product_quantity ?? '',
    });
  };

  const removeLine = (index: number) => setItems(items.filter((_, i) => i !== index));

  // ---- Save ----
  const buildPayload = (lines: RoundDraftLine[]) => {
    if (mode === 'weighing') {
      const body: WeighingRoundPayload = {
        farm_id: farmId,
        sample_date: date,
        entries: lines.map((line) => ({
          batch_id: line.row.batch_id,
          sample_size: Number(line.sample_size),
          average_weight_g: toGrams(Number(line.average_weight_g), line.row.species.weight_unit),
        })),
      };
      return body;
    }

    if (mode === 'harvest') {
      const body: HarvestRoundPayload = {
        farm_id: farmId,
        harvest_date: date,
        product_id: Number(product?.id),
        store_id: Number(storeId),
        reason: reason.trim() || undefined,
        entries: lines.map((line) => ({
          batch_id: line.row.batch_id,
          quantity: Number(line.quantity),
          product_quantity: Number(line.product_quantity),
        })),
      };
      return body;
    }

    if (mode === 'produce') {
      const body: ProduceRoundPayload = {
        farm_id: farmId,
        collection_date: date,
        product_id: Number(product?.id),
        store_id: Number(storeId),
        reason: reason.trim() || undefined,
        entries: lines.map((line) => ({
          batch_id: line.row.batch_id,
          quantity: Number(line.quantity),
        })),
      };
      return body;
    }

    if (mode === 'cost') {
      const body: CostRoundPayload = {
        farm_id: farmId,
        expense_date: date,
        ledger_id: Number(ledger?.id),
        rate: Number(rate),
        reason: reason.trim() || undefined,
        entries: lines.map((line) => ({
          batch_id: line.row.batch_id,
          quantity: Number(line.quantity),
          ...(filled(line.rate) ? { rate: Number(line.rate) } : {}),
        })),
        ...(payNow
          ? {
              pay_now: true as const,
              pay_from_ledger_id: payFrom?.id,
              payment_reference: paymentReference.trim() || undefined,
            }
          : {}),
      };
      return body;
    }

    if (mode === 'mortality') {
      const body: MortalityRoundPayload = {
        farm_id: farmId,
        event_date: date,
        cause: causeForAll.trim() || undefined,
        entries: lines.map((line) => ({
          batch_id: line.row.batch_id,
          quantity: Number(line.quantity),
          ...(filled(line.cause) ? { cause: line.cause!.trim() } : {}),
        })),
      };
      return body;
    }

    const body: FeedingRoundPayload = {
      farm_id: farmId,
      event_date: date,
      type: type as BioInputType,
      reason: type === 'medication' ? reason : undefined,
      store_id: Number(storeId),
      product_id: Number(product?.id),
      measurement_unit_id: Number(measurementUnitId),
      entries: lines.map((line) => ({
        batch_id: line.row.batch_id,
        quantity: Number(line.quantity),
      })),
    };
    return body;
  };

  // A new weight-sample record may wait on the device; everything else goes to the server now.
  const throughOutbox = mode === 'weighing' && !record;

  const save = useMutation({
    mutationFn: async (lines: RoundDraftLine[]): Promise<SaveResult> => {
      const payload = buildPayload(lines);

      if (throughOutbox) {
        const result = await outbox.submit<RoundSaved>({
          kind: ROUND_OUTBOX_KINDS.weighing,
          request: roundRequests.weights(payload as WeighingRoundPayload),
          summary: outboxSummary(
            'weighing',
            farm.name,
            format(text.summary.weighing, { count: lines.length }),
            date
          ),
          context: { farmId: farm.id, farmName: farm.name },
          invalidate: roundSaveKeys(organizationId, 'weighing'),
          replaceId: outboxItem?.id,
        });
        return result.queued ? { queued: true } : { queued: false, data: result.data };
      }

      const data = record
        ? await {
            feeding: () => roundsApi.updateFeeding(record.id, payload as FeedingRoundPayload),
            mortality: () => roundsApi.updateMortality(record.id, payload as MortalityRoundPayload),
            weighing: () => roundsApi.updateWeighing(record.id, payload as WeighingRoundPayload),
            cost: () => roundsApi.updateCost(record.id, payload as CostRoundPayload),
            harvest: () => roundsApi.updateHarvest(record.id, payload as HarvestRoundPayload),
            produce: () => roundsApi.updateProduce(record.id, payload as ProduceRoundPayload),
          }[mode]()
        : await {
            feeding: () => roundsApi.saveFeeding(payload as FeedingRoundPayload),
            mortality: () => roundsApi.saveMortality(payload as MortalityRoundPayload),
            weighing: () => roundsApi.saveWeighing(payload as WeighingRoundPayload),
            cost: () => roundsApi.saveCost(payload as CostRoundPayload),
            harvest: () => roundsApi.saveHarvest(payload as HarvestRoundPayload),
            produce: () => roundsApi.saveProduce(payload as ProduceRoundPayload),
          }[mode]();

      return { queued: false, data };
    },
    onSuccess: (result) => {
      onNotice(savedMessage(result));
      onClose();
      // The outbox refreshes these itself once the server has the record.
      if (!throughOutbox) {
        roundSaveKeys(organizationId, mode).forEach(
          (queryKey) => void queryClient.invalidateQueries({ queryKey })
        );
      }
    },
    onError: (error) => {
      setFieldErrors(refusedFields(error));
      const refused = refusedLines(error);
      if (refused) {
        setRowErrors(
          Object.fromEntries(
            refused
              .filter((line) => line.batch_id != null)
              .map((line) => [Number(line.batch_id), line.message])
          )
        );
        setNotice(text.messages.nothingSaved);

        return;
      }
      setNotice(getErrorMessage(error, masters.failed));
    },
  });

  // Deviation (user decision, 2026-12-23): Save, "Add it and save" and "Save without it" send
  // one save at a time. Web's buttons could start a second save while the first was on its way
  // (two records from one form); here a tap during a save does nothing.
  const submit = async (lines: RoundDraftLine[]) => {
    if (saving.current) return;
    saving.current = true;
    try {
      await save.mutateAsync(lines);
    } catch {
      // Shown by the mutation's onError; the form stays open.
    } finally {
      saving.current = false;
    }
  };

  const attemptSave = () => {
    setRowErrors({});
    if (draftDirty) {
      setShowWarning(true);

      return;
    }
    void submit(items);
  };

  const unitOptions = useMemo(
    () =>
      batches.map((row) => {
        const used = items.some((line) => line.row.batch_id === row.batch_id);

        return {
          value: row.batch_id,
          label: `${row.unit.name} · ${row.batchNo}`,
          disabled: used,
          hint: used ? text.messages.added : standing(row),
        };
      }),
    [batches, items]
  );

  // ---- Totals ----
  const lineRate = (line: RoundDraftLine) => Number(filled(line.rate) ? line.rate : rate);
  const totalQuantity = usedByLines;
  const receivedTotal = items.reduce((sum, line) => sum + Number(line.product_quantity ?? 0), 0);
  const costTotal = items.reduce((sum, line) => sum + Number(line.quantity) * lineRate(line), 0);
  const overStock = mode === 'feeding' && remaining != null && remaining < -EPSILON;
  const canSave =
    headerReady &&
    loadedLines &&
    (canPay || !record?.payment) &&
    items.length + (draftState.complete ? 1 : 0) > 0 &&
    !overStock &&
    !save.isPending;

  const lineColumns: LineColumn<RoundDraftLine>[] = [
    {
      key: 'unit',
      label: text.labels.productionUnit,
      xs: 12,
      render: (line, index) => (
        <Text style={{ color: palette.textPrimary }}>
          <Text style={{ color: palette.textSecondary }}>{`${index + 1}. `}</Text>
          <Strong>{line.row.unit.name}</Strong>
        </Text>
      ),
    },
    { key: 'batch', label: text.labels.batch, xs: 6, render: (line) => line.row.batchNo },
    {
      key: 'stage',
      label: text.labels.stage,
      xs: 6,
      muted: true,
      render: (line) => line.row.stage?.name,
    },
    ...(mode !== 'cost'
      ? [
          {
            key: 'alive',
            label: text.labels.alive,
            xs: 6 as const,
            muted: true,
            render: (line: RoundDraftLine) => line.row.current_quantity.toLocaleString(),
          },
        ]
      : []),
    ...(mode === 'harvest'
      ? [
          {
            key: 'harvested',
            label: text.labels.harvested,
            xs: 6 as const,
            render: (line: RoundDraftLine) => (
              <Strong>{Number(line.quantity).toLocaleString()}</Strong>
            ),
          },
          {
            key: 'received',
            label: text.labels.received,
            xs: 6 as const,
            render: (line: RoundDraftLine) => (
              <Strong>{figure(Number(line.product_quantity))}</Strong>
            ),
          },
        ]
      : []),
    ...(mode === 'produce'
      ? [
          {
            key: 'collected',
            label: text.labels.collected,
            xs: 6 as const,
            render: (line: RoundDraftLine) => <Strong>{figure(Number(line.quantity))}</Strong>,
          },
        ]
      : []),
    ...(mode === 'feeding'
      ? [
          {
            key: 'quantity',
            label: text.labels.quantity,
            xs: 6 as const,
            render: (line: RoundDraftLine) => (
              <Strong>{`${figure(Number(line.quantity))} ${unitSymbol}`}</Strong>
            ),
          },
        ]
      : []),
    ...(mode === 'cost'
      ? [
          {
            key: 'quantity',
            label: text.labels.quantity,
            xs: 4 as const,
            render: (line: RoundDraftLine) => figure(Number(line.quantity)),
          },
          {
            key: 'rate',
            label: text.labels.rate,
            xs: 4 as const,
            render: (line: RoundDraftLine) => (
              <Text style={{ color: palette.textPrimary, opacity: filled(line.rate) ? 1 : 0.7 }}>
                {money(lineRate(line))}
              </Text>
            ),
          },
          {
            key: 'amount',
            label: text.labels.amount,
            xs: 4 as const,
            render: (line: RoundDraftLine) => (
              <Strong>{money(Number(line.quantity) * lineRate(line))}</Strong>
            ),
          },
        ]
      : []),
    ...(mode === 'mortality'
      ? [
          {
            key: 'died',
            label: text.labels.died,
            xs: 6 as const,
            render: (line: RoundDraftLine) => (
              <Strong>{Number(line.quantity).toLocaleString()}</Strong>
            ),
          },
          {
            key: 'cause',
            label: text.labels.cause,
            xs: 12 as const,
            render: (line: RoundDraftLine) => line.cause || causeForAll,
          },
        ]
      : []),
    ...(mode === 'weighing'
      ? [
          {
            key: 'sampleSize',
            label: text.labels.sampleSize,
            xs: 6 as const,
            render: (line: RoundDraftLine) => (
              <Strong>{Number(line.sample_size).toLocaleString()}</Strong>
            ),
          },
          {
            key: 'averageWeight',
            label: text.labels.averageWeight,
            xs: 6 as const,
            render: (line: RoundDraftLine) => (
              <View style={styles.inline}>
                <Strong>
                  {[
                    figure(Number(line.average_weight_g)),
                    normalizeUnit(line.row.species.weight_unit),
                  ].join(' ')}
                </Strong>
                <WeightCheckHint
                  batchId={line.row.batch_id}
                  animalsLabel={line.row.species.count_label}
                  weightUnit={line.row.species.weight_unit}
                  weight={toGrams(Number(line.average_weight_g), line.row.species.weight_unit)}
                  date={date}
                  sampleSize={Number(line.sample_size) || null}
                />
              </View>
            ),
          },
        ]
      : []),
  ];

  const noStock = mode === 'feeding' && !!product && !!storeId && stock.usable === 0;
  const available = stock.usable == null ? '—' : stockWord(stock.usable);
  const availableColor = noStock ? palette.error : stock.usable ? palette.success : palette.divider;
  const draftBackground = isDark ? 'rgba(33, 150, 243, 0.08)' : 'rgba(33, 19, 173, 0.04)';
  const batchesUnavailable = isUnavailableOffline(batchesQuery);
  const keptFieldMessages = Object.entries(fieldErrors)
    .filter(([field]) => field !== DATE_KEYS[mode])
    .map(([, message]) => message);

  const title = record
    ? format(text.edit[mode], { recordNo: record.recordNo })
    : outboxItem
      ? format(text.outbox.fixTitle, { title: text.new[mode] })
      : text.new[mode];

  const sectionLabel = (label: string) => (
    <Text variant="labelSmall" style={[styles.section, { color: palette.textSecondary }]}>
      {label.toUpperCase()}
    </Text>
  );

  // ---- Fields ----
  const quantityFields = () => {
    const issue = draftState.issue;

    if (mode === 'feeding') {
      return (
        <NumberField
          label={text.labels.quantity}
          value={draft.quantity}
          suffix={unitSymbol || undefined}
          error={issue}
          onChange={(value) => setDraft({ ...draft, quantity: value })}
        />
      );
    }
    if (mode === 'harvest') {
      return (
        <View style={styles.row}>
          <View style={styles.cell}>
            <NumberField
              integer
              label={text.labels.harvested}
              value={draft.quantity}
              error={issue}
              onChange={(value) => setDraft({ ...draft, quantity: value })}
            />
          </View>
          <View style={styles.cell}>
            <NumberField
              label={text.labels.received}
              value={draft.product_quantity}
              onChange={(value) => setDraft({ ...draft, product_quantity: value })}
            />
          </View>
        </View>
      );
    }
    if (mode === 'produce') {
      return (
        <NumberField
          label={text.labels.collected}
          value={draft.quantity}
          error={issue}
          onChange={(value) => setDraft({ ...draft, quantity: value })}
        />
      );
    }
    if (mode === 'cost') {
      return (
        <View style={styles.row}>
          <View style={styles.cell}>
            <NumberField
              label={text.labels.quantity}
              value={draft.quantity}
              error={issue}
              onChange={(value) => setDraft({ ...draft, quantity: value })}
            />
          </View>
          <View style={styles.cell}>
            <NumberField
              label={text.labels.rateOverride}
              placeholder={rate}
              value={draft.rate}
              onChange={(value) => setDraft({ ...draft, rate: value })}
            />
          </View>
        </View>
      );
    }
    if (mode === 'mortality') {
      return (
        <View style={styles.row}>
          <View style={styles.narrow}>
            <NumberField
              integer
              label={text.labels.died}
              value={draft.quantity}
              error={issue}
              onChange={(value) => setDraft({ ...draft, quantity: value })}
            />
          </View>
          <View style={styles.cell}>
            <PlainField
              label={text.labels.cause}
              placeholder={causeForAll}
              value={draft.cause ?? ''}
              onChangeText={(value) => setDraft({ ...draft, cause: value })}
            />
          </View>
        </View>
      );
    }

    // Weighing.
    return (
      <View style={styles.row}>
        <View style={styles.cell}>
          <NumberField
            integer
            label={text.labels.sampleSize}
            value={draft.sample_size}
            error={!!issue}
            onChange={(value) => setDraft({ ...draft, sample_size: value })}
          />
        </View>
        <View style={styles.cell}>
          <NumberField
            label={withUnit(text.labels.averageWeight, draftRow?.species.weight_unit)}
            value={draft.average_weight_g}
            error={issue}
            onChange={(value) => setDraft({ ...draft, average_weight_g: value })}
          />
        </View>
        {draftRow ? (
          <View style={styles.hint}>
            <WeightCheckHint
              batchId={draftRow.batch_id}
              animalsLabel={draftRow.species.count_label}
              weightUnit={draftRow.species.weight_unit}
              weight={
                Number(draft.average_weight_g) > 0
                  ? toGrams(Number(draft.average_weight_g), draftRow.species.weight_unit)
                  : null
              }
              date={date}
              sampleSize={Number(draft.sample_size) || null}
            />
          </View>
        ) : null}
      </View>
    );
  };

  const costFields = () => (
    <>
      <LedgerSelect
        label={text.labels.ledger}
        allowedGroups={EXPENSES}
        notAllowedLedgers={NOT_WIP}
        value={ledger?.id ?? null}
        onChange={(selected) =>
          setLedger(selected ? { id: selected.id, name: selected.name } : null)
        }
      />
      <NumberField label={text.labels.rate} value={rate} onChange={setRate} />
      <PlainField label={text.labels.costNote} value={reason} onChangeText={setReason} />

      <View style={[styles.box, { borderColor: palette.divider }]}>
        <View style={styles.inline}>
          <Text variant="titleSmall" style={[styles.flex, { color: palette.textPrimary }]}>
            {text.spread.title}
          </Text>
          <InfoHint text={text.spread.help} />
        </View>
        <NumberField label={text.spread.amount} value={spreadAmount} onChange={setSpreadAmount} />
        <BioMultiSelect
          label={text.spread.group}
          options={unitGroupOptions(spreadGroups.data)}
          value={spreadGroup}
          onChange={setSpreadGroup}
        />
        <BioMultiSelect
          label={text.spread.units}
          options={(spreadUnitList.data ?? []).map((unit) => ({
            value: unit.id,
            label: unit.name,
            hint: unit.unit_group?.path ?? undefined,
          }))}
          value={spreadUnits}
          onChange={setSpreadUnits}
          loading={spreadUnitList.isLoading}
        />
        {/* WEB-QUIRK: web's basis choice can be cleared, which sends an empty basis for the
            server to refuse; kept as web. */}
        <BioSelect
          label={text.spread.basis}
          options={SPREAD_BASES.map((value) => ({ value, label: text.spread.bases[value] }))}
          value={spreadBasis}
          onChange={setSpreadBasis}
        />
        {spreadBasis === 'feed' ? (
          <NumberField
            integer
            label={text.spread.feedDays}
            value={spreadDays}
            onChange={setSpreadDays}
          />
        ) : null}
        <Button
          mode="outlined"
          style={styles.start}
          loading={spread.isPending}
          disabled={!(Number(spreadAmount) > 0) || !date || spread.isPending}
          onPress={() => spread.mutate()}
        >
          {text.spread.button}
        </Button>
      </View>

      {record?.payment ? (
        <RoundNotice severity={canPay ? 'info' : 'warning'}>
          {format(canPay ? text.messages.paidEdit : text.messages.paidNoRights, {
            voucherNo: record.payment.voucherNo,
          })}
        </RoundNotice>
      ) : null}

      {canPay ? (
        <>
          <View style={styles.inline}>
            <Switch
              value={payNow}
              onValueChange={setPayNow}
              accessibilityLabel={text.labels.payNow}
            />
            <Text style={[styles.switchLabel, { color: palette.textPrimary }]}>
              {text.labels.payNow}
            </Text>
            <InfoHint text={text.messages.payNowHelp} />
          </View>
          {payNow ? (
            <>
              <LedgerSelect
                label={text.labels.payFrom}
                allowedGroups={PAY_FROM_GROUPS}
                value={payFrom?.id ?? null}
                onChange={(selected) =>
                  setPayFrom(selected ? { id: selected.id, name: selected.name } : null)
                }
              />
              <PlainField
                label={text.labels.paymentReference}
                value={paymentReference}
                onChangeText={setPaymentReference}
              />
            </>
          ) : null}
        </>
      ) : null}
    </>
  );

  return (
    <>
      <FullScreenDialog
        title={title}
        closeLabel={dictionary.tooltips.close}
        onDismiss={onClose}
        notice={notice}
        onNoticeDismiss={() => setNotice('')}
        footer={
          <>
            <Button onPress={onClose}>{common.cancel}</Button>
            <Button
              mode="contained"
              loading={save.isPending}
              disabled={!canSave}
              onPress={attemptSave}
            >
              {common.submit}
            </Button>
          </>
        }
      >
        <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
          {farm.name}
        </Text>

        {outboxItem?.error ? (
          <RoundNotice severity="error">
            {[`${pendingSync.statuses.rejected}: ${outboxItem.error.message}`, ...keptFieldMessages]
              .filter(Boolean)
              .join('\n')}
          </RoundNotice>
        ) : null}

        {mode === 'weighing' ? (
          <>
            <OfflineDataNotice updatedAt={batchesQuery.dataUpdatedAt} />
            {!online && !editing ? (
              <RoundNotice severity="info">{text.outbox.serverChecksAgain}</RoundNotice>
            ) : null}
          </>
        ) : null}

        {sectionLabel(text.sections.details)}
        <RecordDateField
          label={text.labels.dateTime}
          value={date}
          onChange={setDate}
          error={fieldErrors[DATE_KEYS[mode]]}
        />

        {mode === 'feeding' ? (
          <>
            <BioSelect
              required
              label={text.labels.type}
              options={INPUT_TYPES.map((value) => ({ value, label: inputTypes[value] }))}
              value={type}
              onChange={setType}
            />
            <StorePicker
              label={text.labels.store}
              value={storeId}
              saved={record?.store ?? null}
              onChange={setStoreId}
            />
            {type === 'medication' ? (
              <PlainField label={text.labels.reason} value={reason} onChangeText={setReason} />
            ) : null}
            <ProductPicker
              label={text.labels.product}
              allowedTypes={['Inventory']}
              allowedCategoryIds={categoryIds(farm.input_categories)}
              value={product?.id ?? null}
              onChange={(selected) => {
                setProduct(selected);
                setMeasurementUnitId(
                  selected?.primary_unit?.id ?? selected?.measurement_unit_id ?? ''
                );
              }}
            />
            <View style={styles.row}>
              <View style={styles.cell}>
                <BioSelect
                  required
                  label={text.labels.unit}
                  disabled={!product}
                  options={productUnits.map((unit) => ({ value: unit.id, label: unitLabel(unit) }))}
                  value={measurementUnitId}
                  onChange={setMeasurementUnitId}
                />
              </View>
              <View style={styles.cell}>
                {stock.isFetching ? (
                  <View style={styles.progress}>
                    <ProgressBar indeterminate color={palette.primary} />
                  </View>
                ) : (
                  // Web: a read-only field, green once stock is known, red when there is none;
                  // its tooltip ("Stock held for this farm") is the caption here.
                  <View accessible accessibilityLabel={`${text.labels.available}: ${available}`}>
                    <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
                      {text.labels.available}
                    </Text>
                    <View style={[styles.readOnly, { borderColor: availableColor }]}>
                      <Text style={{ color: palette.textPrimary }}>{available}</Text>
                    </View>
                    <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                      {text.labels.stockFor}
                    </Text>
                  </View>
                )}
              </View>
            </View>
            {noStock ? <RoundNotice severity="warning">{text.messages.noStock}</RoundNotice> : null}
          </>
        ) : null}

        {usesProduct ? (
          <>
            <ProductPicker
              label={text.labels.product}
              allowedTypes={['Inventory']}
              allowedCategoryIds={categoryIds(farm.output_categories)}
              value={product?.id ?? null}
              onChange={setProduct}
            />
            <StorePicker
              label={text.labels.store}
              value={storeId}
              saved={record?.store ?? null}
              onChange={setStoreId}
            />
            <PlainField label={text.labels.costNote} value={reason} onChangeText={setReason} />
          </>
        ) : null}

        {mode === 'cost' ? costFields() : null}

        {mode === 'mortality' ? (
          <PlainField
            label={text.labels.causeAll}
            value={causeForAll}
            onChangeText={setCauseForAll}
          />
        ) : null}

        {sectionLabel(text.sections.lines[mode])}
        <View
          style={[styles.box, { borderColor: palette.divider, backgroundColor: draftBackground }]}
        >
          {batchesUnavailable ? (
            <RoundNotice severity="warning">{dictionary.offline.notAvailableOffline}</RoundNotice>
          ) : null}
          <BioSelect
            label={text.labels.productionUnit}
            loading={isFetching}
            options={unitOptions}
            value={draft.batchId}
            onChange={(value) => setDraft({ ...draft, batchId: value === '' ? '' : Number(value) })}
          />
          {quantityFields()}
          <View style={styles.addRow}>
            {draftRow ? (
              <Text variant="bodySmall" style={[styles.flex, { color: palette.textSecondary }]}>
                {standing(draftRow)}
              </Text>
            ) : (
              <View style={styles.flex} />
            )}
            <IconButton
              icon="check"
              mode="outlined"
              iconColor={palette.primary}
              style={[
                styles.button,
                { borderColor: draftState.complete ? palette.primary : palette.divider },
              ]}
              accessibilityLabel={text.messages.add}
              disabled={!draftState.complete}
              onPress={() => addLine()}
            />
          </View>
        </View>

        {Object.keys(rowErrors).length > 0 ? (
          <RoundNotice severity="error">{text.messages.nothingSaved}</RoundNotice>
        ) : null}

        {items.length > 0 ? (
          <LineList<RoundDraftLine>
            columns={lineColumns}
            rows={items}
            rowKey={(line) => line.row.batch_id}
            flagged={(line) => !!rowErrors[line.row.batch_id]}
            actions={(_, index) => (
              <>
                <IconButton
                  icon="pencil-outline"
                  size={20}
                  style={styles.button}
                  accessibilityLabel={text.messages.edit}
                  onPress={() => editLine(index)}
                />
                <IconButton
                  icon="delete-outline"
                  size={20}
                  iconColor={palette.error}
                  style={styles.button}
                  accessibilityLabel={text.messages.remove}
                  onPress={() => removeLine(index)}
                />
              </>
            )}
            footer={(line) =>
              rowErrors[line.row.batch_id] ? (
                <Text variant="bodySmall" style={{ color: palette.error }}>
                  {`${line.row.unit.name} · ${line.row.batchNo}: ${rowErrors[line.row.batch_id]}`}
                </Text>
              ) : null
            }
          />
        ) : null}

        {items.length > 0 && mode === 'feeding' ? (
          <View style={[styles.box, { borderColor: palette.divider }]}>
            <View style={styles.row}>
              <View style={styles.third}>
                <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
                  {text.labels.available}
                </Text>
                <Text variant="titleMedium" style={{ color: palette.textPrimary }}>
                  {stock.usable == null ? '—' : stockWord(stock.usable)}
                </Text>
              </View>
              <View style={styles.third}>
                <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
                  {[
                    text.labels.thisRecord,
                    format(text.messages.total, { count: items.length }),
                  ].join(' · ')}
                </Text>
                <Text variant="titleMedium" style={{ color: palette.textPrimary }}>
                  {stockWord(totalQuantity)}
                </Text>
              </View>
              <View style={styles.third}>
                <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
                  {text.labels.remaining}
                </Text>
                <Text
                  variant="titleMedium"
                  style={{
                    color: overStock
                      ? palette.error
                      : remaining === 0
                        ? palette.warning
                        : palette.success,
                  }}
                >
                  {remaining == null ? '—' : stockWord(remaining)}
                </Text>
              </View>
            </View>
            {stock.available != null &&
            stock.usable != null &&
            stock.usable < stock.available - EPSILON ? (
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {text.messages.laterMovements}
              </Text>
            ) : null}
            {overStock ? <RoundNotice severity="error">{text.messages.over}</RoundNotice> : null}
          </View>
        ) : null}

        {items.length > 0 && mode !== 'feeding' ? (
          <Text variant="titleMedium" style={[styles.total, { color: palette.textPrimary }]}>
            {mode === 'weighing'
              ? format(text.messages.total, { count: items.length })
              : format(text.messages.totalQuantity, {
                  count: items.length,
                  quantity:
                    mode === 'cost'
                      ? money(costTotal)
                      : figure(mode === 'harvest' ? receivedTotal : totalQuantity),
                })}
          </Text>
        ) : null}
      </FullScreenDialog>

      <Portal>
        <Dialog visible={showWarning} onDismiss={() => setShowWarning(false)}>
          <Dialog.Title>{text.messages.unsaved.title}</Dialog.Title>
          <Dialog.Content>
            <Text style={{ color: palette.textPrimary }}>{text.messages.unsaved.message}</Text>
          </Dialog.Content>
          <Dialog.Actions style={styles.warningActions}>
            <Button
              disabled={!draftState.complete}
              onPress={() => {
                setShowWarning(false);
                const next = addLine();
                if (next) void submit(next);
              }}
            >
              {text.messages.unsaved.addAndSave}
            </Button>
            <Button
              textColor={palette.secondary}
              disabled={items.length === 0}
              onPress={() => {
                setShowWarning(false);
                setDraft(freshDraft());
                void submit(items);
              }}
            >
              {text.messages.unsaved.saveWithout}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { letterSpacing: 1, marginTop: 8, fontFamily: fonts.semiBold },
  row: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  cell: { flex: 1 },
  narrow: { width: 110 },
  third: { flex: 1, gap: 2 },
  hint: { paddingTop: 30 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  switchLabel: { flex: 1 },
  box: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 12 },
  progress: { paddingTop: 44 },
  fieldLabel: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  readOnly: {
    borderWidth: 1,
    borderRadius: 10,
    minHeight: 50,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  button: { margin: 0, width: 44, height: 44 },
  start: { alignSelf: 'flex-start' },
  total: { textAlign: 'right', fontFamily: fonts.semiBold },
  warningActions: { flexWrap: 'wrap' },
});
