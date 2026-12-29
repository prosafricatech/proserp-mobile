// Port of live-repo bioProduction/batches/BatchTables.tsx: the lists on the batch page's tabs
// (stages, inputs, costs, mortality, weights, movements, write-offs and harvests, produce), each
// as cards on a phone (ResponsiveTable), with the paged ones' totals above and their pages
// below. Money columns only for those who may see money (useBioAccess().finance).

import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { batchesApi } from '../../../../api/modules/bioProduction/batches/services';
import type {
  Batch,
  BatchExpense,
  BatchHarvest,
  BatchInput,
  BatchMortality,
  BatchProduce,
  BatchStage,
  BioInputType,
} from '../../../../api/modules/bioProduction/types';
import { useAuth } from '../../../../auth/AuthProvider';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { bioKeys } from '../../bioQueries';
import BioSelect from '../../shared/BioSelect';
import WeightCheckHint from '../../shared/WeightCheckHint';
import { animalText } from '../../shared/animalText';
import { stamp } from '../../shared/dateTime';
import { useBioAccess } from '../../shared/useBioAccess';
import { fromGrams, withUnit } from '../../shared/weightUnit';
import { money, num } from '../batchFormat';
import PagedFooter from './PagedFooter';
import ResponsiveTable, { type ResponsiveColumn } from './ResponsiveTable';

const bio = dictionary.bioProduction;
const text = bio.batches;
const t = text.tables;
const common = bio.common;

const INPUT_TYPES: BioInputType[] = ['feed', 'medication', 'other'];

const day = (value: string | null | undefined) => stamp(value);

/** Columns that are shown only to those who may see money. */
const ifFinance = <T,>(finance: boolean, ...columns: T[]): T[] => (finance ? columns : []);

/** A batch tab's list: cards on a phone. */
function SimpleTable<T extends { id: number | string }>({
  columns,
  rows,
}: {
  columns: ResponsiveColumn<T>[];
  rows: T[];
}) {
  return <ResponsiveTable columns={columns} rows={rows} rowKey={(row) => row.id} empty={t.empty} />;
}

function RemoveButton({ onPress, label }: { onPress: () => void; label: string }) {
  const { palette } = useAppTheme();
  return (
    <IconButton
      icon="delete-outline"
      iconColor={palette.error}
      size={20}
      style={styles.iconButton}
      accessibilityLabel={label}
      onPress={onPress}
    />
  );
}

function EditButton({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <IconButton
      icon="pencil-outline"
      size={20}
      style={styles.iconButton}
      accessibilityLabel={label}
      onPress={onPress}
    />
  );
}

type Paging = {
  page: number;
  limit: number;
  total: number;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
};

/** A headline figure above a paged list, beside its filter. */
function TotalBar({
  label,
  value,
  children,
}: {
  label?: string;
  value?: string;
  children?: React.ReactNode;
}) {
  const { palette } = useAppTheme();

  return (
    <View style={styles.totalBar}>
      {children ? <View style={styles.totalFilter}>{children}</View> : null}
      {label ? (
        <Text style={[styles.totalText, { color: palette.textPrimary }]}>
          {`${label}: `}
          <Text style={styles.bold}>{value}</Text>
        </Text>
      ) : null}
    </View>
  );
}

/** The number of the daily record an entry was made on, opening it; a dash when it has none. */
function RecordLink({
  recordNo,
  recordId,
  onOpen,
}: {
  recordNo?: string | null;
  recordId?: number | null;
  onOpen: (recordId: number) => void;
}) {
  const { palette } = useAppTheme();
  if (!recordId) return <Text style={[styles.value, { color: palette.textPrimary }]}>—</Text>;

  const label = recordNo ?? `#${recordId}`;
  return (
    <Pressable
      onPress={() => onOpen(recordId)}
      accessibilityRole="link"
      accessibilityLabel={format(text.mobile.openRecord, { record: label })}
      hitSlop={12}
    >
      <Text style={[styles.link, { color: palette.primary }]}>{label}</Text>
    </Pressable>
  );
}

// ---- Stages ----

/** The batch's stages; with `onEditStage`, each one can have its start date corrected. */
export function StagesTable({
  batch,
  onEditStage,
}: {
  batch: Batch;
  onEditStage?: (stage: BatchStage) => void;
}) {
  const { palette } = useAppTheme();
  const { finance } = useBioAccess();
  const weightUnit = batch.species_template?.weight_unit;

  const columns: ResponsiveColumn<BatchStage>[] = [
    { label: t.stage, render: (s) => s.name },
    {
      label: t.period,
      render: (s) => `${day(s.start_date)} → ${s.end_date ? day(s.end_date) : '…'}`,
    },
    { label: t.opening, align: 'right', render: (s) => num(s.opening_quantity, 0) },
    {
      label: t.closing,
      align: 'right',
      render: (s) => (s.closing_quantity == null ? '—' : num(s.closing_quantity, 0)),
    },
    {
      label: withUnit(t.openingWeight, weightUnit),
      align: 'right',
      render: (s) =>
        s.opening_avg_weight_g == null
          ? '—'
          : num(fromGrams(Number(s.opening_avg_weight_g), weightUnit), 4),
    },
    {
      label: withUnit(t.closingWeight, weightUnit),
      align: 'right',
      render: (s) =>
        s.closing_avg_weight_g == null
          ? '—'
          : num(fromGrams(Number(s.closing_avg_weight_g), weightUnit), 4),
    },
    { label: t.mortality, align: 'right', render: (s) => num(s.mortality_quantity, 0) },
    {
      label: t.mortalityPct,
      align: 'right',
      render: (s) => (s.mortality_pct == null ? '—' : `${num(s.mortality_pct)}%`),
    },
    {
      label: t.allowance,
      align: 'right',
      render: (s) => (s.normal_mortality_pct == null ? '—' : `${num(s.normal_mortality_pct)}%`),
    },
    {
      label: t.abnormal,
      align: 'right',
      render: (s) =>
        s.abnormal_mortality_quantity ? (
          <Text style={[styles.value, { color: palette.error }]}>
            {num(s.abnormal_mortality_quantity, 0)}
          </Text>
        ) : (
          '—'
        ),
    },
    ...ifFinance<ResponsiveColumn<BatchStage>>(finance, {
      label: t.cost,
      align: 'right',
      render: (s) => money(batch.costs?.by_stage?.[s.id] ?? 0),
    }),
    ...(onEditStage
      ? [
          {
            label: '',
            align: 'right' as const,
            render: (s: BatchStage) => (
              <EditButton label={text.dialogs.stageDate.edit} onPress={() => onEditStage(s)} />
            ),
          },
        ]
      : []),
  ];

  return <SimpleTable rows={batch.stages ?? []} columns={columns} />;
}

// ---- Inputs ----

type InputsTableProps = Paging & {
  inputs: BatchInput[];
  canEdit: boolean;
  onRemove: (input: BatchInput) => void;
  /**
   * Corrects the input: through its daily record when it has one, otherwise in place. Offered
   * only when nothing else shares it.
   */
  onEdit?: (input: BatchInput) => void;
  onOpenRecord: (recordId: number) => void;
  type: string | number;
  onTypeChange: (type: string | number) => void;
  totalCost: number;
};

/** The batch's feed and medication, a page at a time, filterable by type. */
export function InputsTable({
  inputs,
  onRemove,
  onEdit,
  onOpenRecord,
  canEdit,
  type,
  onTypeChange,
  totalCost,
  ...paging
}: InputsTableProps) {
  const { palette } = useAppTheme();
  const { finance } = useBioAccess();

  const columns: ResponsiveColumn<BatchInput>[] = [
    { label: t.date, render: (i) => day(i.event_date) },
    {
      label: t.type,
      render: (i) => text.inputTypes[i.type] + (i.reason ? ` — ${i.reason}` : ''),
    },
    { label: t.stage, render: (i) => i.stage?.name },
    {
      label: t.product,
      render: (i) => (
        <View>
          {i.items.map((item, index) => (
            <Text key={index} style={[styles.value, { color: palette.textPrimary }]}>
              {`${item.product?.name ?? item.product?.item_name ?? ''} · ${num(item.quantity, 5)} ${
                item.measurement_unit?.symbol ?? ''
              } ${finance ? ` @ ${money(item.rate)}` : ''}`}
            </Text>
          ))}
        </View>
      ),
    },
    { label: t.store, render: (i) => i.store?.name },
    ...ifFinance<ResponsiveColumn<BatchInput>>(finance, {
      label: t.cost,
      align: 'right',
      render: (i) => money(i.cost),
    }),
    {
      label: t.record,
      render: (i) => (
        <RecordLink recordNo={i.recordNo} recordId={i.daily_record_id} onOpen={onOpenRecord} />
      ),
    },
    // An input on a record shared with other lines is deleted from Daily Records; one of its own
    // record, or older with none, is removed here.
    {
      label: '',
      align: 'right',
      render: (i) =>
        canEdit && (i.record_lines ?? 1) <= 1 ? (
          <>
            {onEdit ? <EditButton label={common.edit} onPress={() => onEdit(i)} /> : null}
            <RemoveButton label={text.dialogs.confirmDeleteInput} onPress={() => onRemove(i)} />
          </>
        ) : null,
    },
  ];

  return (
    <>
      <TotalBar
        label={finance ? t.totalCost : undefined}
        value={finance ? money(totalCost) : undefined}
      >
        <BioSelect
          label={t.type}
          options={INPUT_TYPES.map((value) => ({ value, label: text.inputTypes[value] }))}
          value={type}
          onChange={onTypeChange}
        />
      </TotalBar>
      <SimpleTable rows={inputs} columns={columns} />
      <PagedFooter {...paging} />
    </>
  );
}

// ---- Costs ----

type ExpensesTableProps = Paging & {
  rows: BatchExpense[];
  canEdit: boolean;
  onRemove: (id: number) => void;
  totalAmount: number;
};

/** Costs capitalised into the batch, a page at a time. */
export function ExpensesTable({
  rows,
  onRemove,
  canEdit,
  totalAmount,
  ...paging
}: ExpensesTableProps) {
  const { finance } = useBioAccess();

  const columns: ResponsiveColumn<BatchExpense>[] = [
    { label: t.date, render: (e) => day(e.expense_date) },
    { label: t.ledger, render: (e) => e.ledger?.name },
    { label: t.quantity, align: 'right', render: (e) => num(e.quantity, 5) },
    ...ifFinance<ResponsiveColumn<BatchExpense>>(
      finance,
      { label: t.rate, align: 'right', render: (e) => money(e.rate) },
      { label: t.amount, align: 'right', render: (e) => money(e.amount) }
    ),
    { label: t.remarks, render: (e) => e.remarks },
    {
      label: '',
      align: 'right',
      render: (e) =>
        canEdit ? (
          <RemoveButton label={text.dialogs.confirmDeleteExpense} onPress={() => onRemove(e.id)} />
        ) : null,
    },
  ];

  return (
    <>
      {finance ? <TotalBar label={t.totalCost} value={money(totalAmount)} /> : null}
      <SimpleTable rows={rows} columns={columns} />
      <PagedFooter {...paging} />
    </>
  );
}

// ---- Mortality ----

type MortalityTableProps = Paging & {
  batch: Batch;
  rows: BatchMortality[];
  totalQuantity: number;
  onOpenRecord: (recordId: number) => void;
  /** Set when the person may change losses: they may record and the batch is open. */
  onEdit?: (row: BatchMortality) => void;
  onDelete?: (row: BatchMortality) => void;
};

/**
 * Every loss recorded against the batch, a page at a time, each with the daily record it was
 * made on. A loss on a record shared with other lines is changed from Daily Records.
 */
export function MortalityTable({
  batch,
  rows,
  totalQuantity,
  onOpenRecord,
  onEdit,
  onDelete,
  ...paging
}: MortalityTableProps) {
  const animals = batch.species_template?.count_label;
  const stageNames: Record<number, string> = Object.fromEntries(
    (batch.stages ?? []).map((stage) => [stage.id, stage.name])
  );

  const columns: ResponsiveColumn<BatchMortality>[] = [
    { label: t.date, render: (m) => day(m.event_date) },
    { label: t.stage, render: (m) => stageNames[m.batch_stage_id] },
    { label: animalText(t.fish, animals), align: 'right', render: (m) => num(m.quantity, 0) },
    { label: t.cause, render: (m) => m.cause },
    { label: t.remarks, render: (m) => m.remarks },
    {
      label: t.record,
      render: (m) => (
        <RecordLink
          recordNo={m.daily_record?.recordNo}
          recordId={m.daily_record_id}
          onOpen={onOpenRecord}
        />
      ),
    },
    ...(onEdit && onDelete
      ? [
          {
            label: '',
            align: 'right' as const,
            render: (m: BatchMortality) =>
              m.daily_record && m.daily_record.lines_count <= 1 ? (
                <>
                  <EditButton label={common.edit} onPress={() => onEdit(m)} />
                  <RemoveButton label={common.delete} onPress={() => onDelete(m)} />
                </>
              ) : null,
          },
        ]
      : []),
  ];

  return (
    <>
      <TotalBar label={animalText(t.totalLost, animals)} value={num(totalQuantity, 0)} />
      <SimpleTable rows={rows} columns={columns} />
      <PagedFooter {...paging} />
    </>
  );
}

// ---- Weights ----

type Weighing = NonNullable<Batch['weight_samplings']>[number];

export function WeightsTable({ batch }: { batch: Batch }) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const unit = batch.species_template?.weight_unit;
  const samplings = batch.weight_samplings ?? [];

  // How many warnings each weighing carries, in one call, so the icons are marked before any is
  // opened.
  const { data: marks } = useQuery({
    queryKey: bioKeys.batches.weightChecks(organizationId, batch.id, samplings.length),
    queryFn: () => batchesApi.weightChecks(batch.id),
    enabled: organizationId != null && batch.status === 'on progress' && samplings.length > 0,
    retry: false,
  });

  const columns: ResponsiveColumn<Weighing>[] = [
    { label: t.date, render: (w) => day(w.sample_date) },
    { label: t.sample, align: 'right', render: (w) => num(w.sample_size, 0) },
    {
      label: withUnit(t.avgWeight, unit),
      align: 'right',
      render: (w) => num(fromGrams(Number(w.average_weight_g), unit), 4),
    },
    { label: t.remarks, render: (w) => w.remarks },
    // What each weighing did to the feed projection and whether it is worth a second look, for a
    // batch still open.
    ...(batch.status === 'on progress'
      ? [
          {
            label: '',
            align: 'right' as const,
            render: (w: Weighing) => (
              <WeightCheckHint
                lazy
                batchId={batch.id}
                animalsLabel={batch.species_template?.count_label}
                weightUnit={unit}
                weight={Number(w.average_weight_g)}
                date={String(w.sample_date)}
                sampleSize={w.sample_size}
                sampleId={w.id}
                warnings={marks?.warnings?.[w.id] ?? 0}
              />
            ),
          },
        ]
      : []),
  ];

  return (
    <SimpleTable
      rows={[...samplings].sort(
        (a, b) => String(b.sample_date).localeCompare(String(a.sample_date)) || b.id - a.id
      )}
      columns={columns}
    />
  );
}

// ---- Movements ----

type Transfer = NonNullable<Batch['unit_transfers']>[number];

export function MovementsTable({ batch }: { batch: Batch }) {
  const columns: ResponsiveColumn<Transfer>[] = [
    { label: t.date, render: (m) => day(m.transfer_date) },
    { label: t.from, render: (m) => m.from_unit?.name },
    { label: t.to, render: (m) => m.to_unit?.name },
    { label: t.remarks, render: (m) => m.remarks },
  ];

  return (
    <SimpleTable
      rows={[...(batch.unit_transfers ?? [])].sort(
        (a, b) => String(b.transfer_date).localeCompare(String(a.transfer_date)) || b.id - a.id
      )}
      columns={columns}
    />
  );
}

// ---- Write-offs and harvests ----

type OutcomeRow = {
  id: string;
  date: string;
  kind: string;
  fish: number;
  amount: number | string;
  perUnit: number | null;
  harvest: BatchHarvest | null;
};

type OutcomesTableProps = {
  batch: Batch;
  onEditHarvest: (harvest: BatchHarvest) => void;
  onDeleteHarvest: (harvest: BatchHarvest) => void;
  /** False hides the correct and remove buttons, for someone who may only look. */
  canChange?: boolean;
};

/** Write-offs and harvests. Only the latest harvest can be corrected or taken back. */
export function OutcomesTable({
  batch,
  onEditHarvest,
  onDeleteHarvest,
  canChange = true,
}: OutcomesTableProps) {
  const { finance } = useBioAccess();
  const latest = [...(batch.harvests ?? [])]
    .sort((a, b) => String(a.harvest_date).localeCompare(String(b.harvest_date)) || a.id - b.id)
    .at(-1);
  const animals = batch.species_template?.count_label;

  const rows: OutcomeRow[] = [
    ...(batch.mortality_writeoffs ?? []).map((w) => ({
      id: `w${w.id}`,
      date: w.writeoff_date,
      kind: w.kind === 'abnormal' ? t.abnormalKind : t.residualKind,
      fish: w.quantity,
      amount: w.amount,
      perUnit: w.kind === 'abnormal' ? Number(w.cost_per_fish) : null,
      harvest: null,
    })),
    ...(batch.harvests ?? []).map((h) => ({
      id: `h${h.id}`,
      date: h.harvest_date,
      kind: t.stock,
      fish: h.quantity,
      amount: h.cost_amount,
      perUnit: h.cost_per_unit,
      harvest: h.id === latest?.id ? h : null,
    })),
  ].sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const columns: ResponsiveColumn<OutcomeRow>[] = [
    { label: t.date, render: (r) => day(r.date) },
    { label: t.kind, render: (r) => r.kind },
    { label: animalText(t.fish, animals), align: 'right', render: (r) => num(r.fish, 0) },
    ...ifFinance<ResponsiveColumn<OutcomeRow>>(
      finance,
      { label: t.amount, align: 'right', headline: true, render: (r) => money(r.amount) },
      {
        label: t.costPerUnit,
        align: 'right',
        render: (r) => (r.perUnit == null ? '—' : money(r.perUnit)),
      }
    ),
    {
      label: '',
      align: 'right',
      render: (r) =>
        r.harvest && canChange ? (
          <>
            <EditButton label={common.edit} onPress={() => onEditHarvest(r.harvest!)} />
            <RemoveButton label={common.delete} onPress={() => onDeleteHarvest(r.harvest!)} />
          </>
        ) : null,
    },
  ];

  return <SimpleTable rows={rows} columns={columns} />;
}

// ---- Produce ----

type ProduceTableProps = Paging & {
  rows: BatchProduce[];
  totalCost: number;
  /** The collection that may be corrected or taken back: the latest one, while the batch is open. */
  latestId?: number;
  onEdit: (row: BatchProduce) => void;
  onDelete: (row: BatchProduce) => void;
};

/** Produce collected from the animals (eggs from laying hens), newest first, a page at a time. */
export function ProduceTable({
  rows,
  totalCost,
  latestId,
  onEdit,
  onDelete,
  ...paging
}: ProduceTableProps) {
  const { finance } = useBioAccess();

  const columns: ResponsiveColumn<BatchProduce>[] = [
    { label: t.date, render: (r) => day(r.collection_date) },
    { label: t.product, render: (r) => r.product?.name ?? r.product?.item_name },
    { label: t.quantity, align: 'right', render: (r) => num(r.product_quantity, 5) },
    ...ifFinance<ResponsiveColumn<BatchProduce>>(
      finance,
      { label: t.runningCost, align: 'right', render: (r) => money(r.running_cost_amount) },
      { label: t.depreciation, align: 'right', render: (r) => money(r.depreciation_amount) },
      { label: t.cost, align: 'right', headline: true, render: (r) => money(r.cost_amount) },
      {
        label: t.costPerUnit,
        align: 'right',
        render: (r) => (r.cost_per_unit == null ? '—' : money(r.cost_per_unit)),
      }
    ),
    { label: t.remarks, render: (r) => r.remarks },
    {
      label: '',
      align: 'right',
      render: (r) =>
        r.id === latestId ? (
          <>
            <EditButton label={common.edit} onPress={() => onEdit(r)} />
            <RemoveButton label={common.delete} onPress={() => onDelete(r)} />
          </>
        ) : null,
    },
  ];

  return (
    <>
      {finance ? <TotalBar label={t.totalCost} value={money(totalCost)} /> : null}
      <SimpleTable rows={rows} columns={columns} />
      <PagedFooter {...paging} />
    </>
  );
}

const styles = StyleSheet.create({
  iconButton: { margin: 0, width: 44, height: 44 },
  totalBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 8,
  },
  totalFilter: { flexGrow: 1, minWidth: 200 },
  totalText: { fontSize: 14 },
  bold: { fontFamily: fonts.bold },
  link: { fontFamily: fonts.medium, fontSize: 14, textDecorationLine: 'underline' },
  value: { fontFamily: fonts.medium, fontSize: 14 },
});
