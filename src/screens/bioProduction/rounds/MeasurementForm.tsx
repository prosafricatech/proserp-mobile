// Port of live-repo bioProduction/rounds/MeasurementForm.tsx: readings taken at one time,
// entered the way a feeding record is: when and which parameters, then a line for each unit
// measured (pick the units, a whole group or a kind of unit, type what was read, add it). Only
// the readings actually taken are typed; a unit does not have to be given a value for every
// parameter, and units not measured are simply left out. The parameters last measured on a farm
// are remembered on the device (web localStorage bio-measure-parameters-{farmId}, here
// AsyncStorage with the same key).
//
// It renders its own full-screen dialog; `item` loads a saved record for correction. Web reads
// the farm from FarmFirstPage's context; contexts do not reach Paper portals, so it is a prop.
//
// Offline (Hatua 12, user decision 2026-12-23): a new measurement record goes through the
// outbox, so it is kept on the device without a network and sent later; the parameters, units
// and groups come from the copies saved on the device. `outboxItem` opens a kept record the
// server refused, to be fixed and saved in its place. Corrections are saved online only.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Button,
  Dialog,
  HelperText,
  IconButton,
  Portal,
  ProgressBar,
  SegmentedButtons,
  Text,
  TextInput,
} from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { roundRequests, roundsApi } from '../../../api/modules/bioProduction/rounds/services';
import type {
  BioFarm,
  BioMeasurementParameter,
  BioProductionUnit,
  MeasurementRoundPayload,
  RoundRecord,
  RoundSaved,
} from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { EmptyState, ErrorState } from '../../../components/common/ScreenState';
import OfflineDataNotice from '../../../components/offline/OfflineDataNotice';
import { dictionary, format } from '../../../i18n';
import { outbox, type OutboxItem } from '../../../lib/offline/outbox';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { bioKeys } from '../bioQueries';
import { rangeText, statusOf } from '../measurementParameters/rangeText';
import BioMultiSelect from '../shared/BioMultiSelect';
import {
  isUnavailableOffline,
  useBioFarmUnits,
  useBioMeasurementParameterOptions,
  useBioUnitGroupOptions,
} from '../shared/bioReferenceQueries';
import { nowStamp } from '../shared/dateTime';
import { unitGroupOptions } from '../shared/useUnitGroups';
import LineList, { Strong, type LineColumn } from './LineList';
import PlainField from './PlainField';
import RecordDateField from './RecordDateField';
import RoundNotice from './RoundNotice';
import {
  measurementSaveKeys,
  outboxSummary,
  refusedFields,
  refusedLines,
  ROUND_OUTBOX_KINDS,
  savedMessage,
  type SaveResult,
} from './roundSaves';

const text = dictionary.bioProduction.rounds;
const mp = dictionary.bioProduction.measurementParameters;
const common = dictionary.bioProduction.common;
const unitTypes = dictionary.bioProduction.productionUnits.types;
const pendingSync = dictionary.offline.pendingSync;
const masters = dictionary.masters.common;

const STAMP = 'YYYY-MM-DD HH:mm:ss';
const NO_PARAMETERS: BioMeasurementParameter[] = [];
const NO_UNITS: BioProductionUnit[] = [];
const NO_IDS: number[] = [];

type Line = { unitId: number; values: Record<number, string> };

type Draft = {
  unitIds: number[];
  groupIds: number[];
  /** Kinds of unit (pond, cage, ...): every unit of the farm of that kind. */
  types: string[];
  values: Record<number, string>;
};

type Target = 'unit' | 'group' | 'type';

const emptyDraft: Draft = { unitIds: [], groupIds: [], types: [], values: {} };
const filled = (value?: string) => value !== undefined && value.trim() !== '';

/** Digits, one decimal point and a leading minus: what a reading can contain. */
const cleanNumber = (value: string) => {
  const cleaned = value.replace(/[^\d.-]/g, '').replace(/(?!^)-/g, '');
  const dot = cleaned.indexOf('.');

  return dot === -1
    ? cleaned
    : cleaned.slice(0, dot + 1) + cleaned.slice(dot + 1).replace(/\./g, '');
};

const storageKey = (farmId: number) => `bio-measure-parameters-${farmId}`;

const parameterLabel = (parameter: BioMeasurementParameter) =>
  `${parameter.name}${parameter.unit_label ? ` (${parameter.unit_label})` : ''}`;

/** The lines a saved record or a kept request holds: one per unit, its readings by parameter. */
const linesOf = (readings: { unitId: number; parameterId: number; value: number }[]) => {
  const byUnit = new Map<number, Line>();
  readings.forEach(({ unitId, parameterId, value }) => {
    const own = byUnit.get(unitId) ?? { unitId, values: {} };
    own.values[parameterId] = String(value);
    byUnit.set(unitId, own);
  });

  return Array.from(byUnit.values());
};

const recordReadings = (record: RoundRecord) =>
  (record.lines ?? [])
    .filter((line) => line.unit && line.parameter)
    .map((line) => ({
      unitId: line.unit!.id,
      parameterId: line.parameter!.id,
      value: Number(line.value),
    }));

const keptReadings = (body: MeasurementRoundPayload) =>
  body.entries.flatMap((entry) =>
    entry.readings.map((reading) => ({
      unitId: entry.unit_id,
      parameterId: reading.parameter_id,
      value: reading.value,
    }))
  );

/**
 * The server's refusals name the unit (`unit_id`), and the outbox keeps it for kept records.
 * Refusals without a unit are listed above the lines instead.
 */
const byUnit = (rows: { unit_id?: number | string; message: string }[]) =>
  rows.reduce<Record<number, string[]>>((all, row) => {
    if (row.unit_id == null) return all;
    const id = Number(row.unit_id);

    return { ...all, [id]: [...(all[id] ?? []), row.message] };
  }, {});

export type MeasurementFormProps = {
  farm: BioFarm;
  /** A saved record to correct; the list passes the record, so its number titles the form. */
  item?: { id: number; recordNo?: string } | null;
  /** A measurement record kept on the device that the server refused, opened to be fixed. */
  outboxItem?: OutboxItem | null;
  onClose: () => void;
  onNotice: (message: string) => void;
};

/** Web's wrapper: a saved record is loaded with its readings before it is edited. */
export default function MeasurementForm({
  farm,
  item,
  outboxItem,
  onClose,
  onNotice,
}: MeasurementFormProps) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const editing = !!item?.id;

  const recordQuery = useQuery({
    queryKey: bioKeys.rounds.editDetail(organizationId, item?.id),
    queryFn: () => roundsApi.get(item!.id),
    enabled: editing && organizationId != null,
    gcTime: 0,
  });
  const record = recordQuery.data;

  if (!editing || record) {
    return (
      <MeasurementFormBody
        farm={farm}
        record={record ?? null}
        outboxItem={editing ? null : (outboxItem ?? null)}
        onClose={onClose}
        onNotice={onNotice}
      />
    );
  }

  const unavailable = isUnavailableOffline(recordQuery);

  return (
    <FullScreenDialog
      title={
        item?.recordNo ? format(text.edit.measurement, { recordNo: item.recordNo }) : common.edit
      }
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
  farm: BioFarm;
  record: RoundRecord | null;
  outboxItem: OutboxItem | null;
  onClose: () => void;
  onNotice: (message: string) => void;
};

function MeasurementFormBody({ farm, record, outboxItem, onClose, onNotice }: BodyProps) {
  const { palette, isDark } = useAppTheme();
  const queryClient = useQueryClient();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  // A kept record being fixed: what it was saved with.
  const kept = outboxItem ? (outboxItem.request.data as MeasurementRoundPayload) : null;
  const rememberedKey = bioKeys.rounds.rememberedParameters(organizationId, farm.id);

  // ---- The record's details ----
  const [measuredAt, setMeasuredAt] = useState(() => {
    const firstReading = record?.lines?.[0]?.measured_at;
    if (firstReading) return dayjs(firstReading).format(STAMP);
    return kept?.measured_at ?? nowStamp();
  });
  const [reason, setReason] = useState(record?.reason ?? kept?.reason ?? '');
  const [lines, setLines] = useState<Line[]>(() =>
    record ? linesOf(recordReadings(record)) : kept ? linesOf(keptReadings(kept)) : []
  );
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  // Readings are typed for one unit, or once for a whole group or kind and then given to each
  // unit in it.
  const [target, setTarget] = useState<Target>('unit');
  const [rowErrors, setRowErrors] = useState<Record<number, string[]>>(() =>
    byUnit(outboxItem?.error?.rowErrors ?? [])
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>(
    () => outboxItem?.error?.fieldErrors ?? {}
  );
  const [showWarning, setShowWarning] = useState(false);
  const [notice, setNotice] = useState('');
  // One save at a time: a second tap while the first is on its way does nothing.
  const saving = useRef(false);

  // ---- Reference data (saved on the device) ----
  const parameterQuery = useBioMeasurementParameterOptions();
  const unitQuery = useBioFarmUnits(farm.id);
  const groupQuery = useBioUnitGroupOptions(farm.id, 'active');
  const parameterList = parameterQuery.data ?? NO_PARAMETERS;
  const unitList = unitQuery.data ?? NO_UNITS;
  const groupList = groupQuery.data;

  // The parameters last measured on this farm: the record's own when editing or fixing.
  const remembered = useQuery({
    queryKey: rememberedKey,
    queryFn: async (): Promise<number[]> => {
      try {
        const saved = JSON.parse((await AsyncStorage.getItem(storageKey(farm.id))) ?? '[]');
        return Array.isArray(saved) ? saved.map(Number).filter(Number.isFinite) : [];
      } catch {
        // Remembering the choice is a convenience only.
        return [];
      }
    },
    enabled: !record && !kept,
    networkMode: 'always',
    staleTime: Infinity,
  });
  const [chosenIds, setChosenIds] = useState<number[] | null>(null);
  const ownIds = useMemo(
    () =>
      record
        ? Array.from(new Set(recordReadings(record).map((reading) => reading.parameterId)))
        : kept
          ? Array.from(new Set(keptReadings(kept).map((reading) => reading.parameterId)))
          : null,
    [record, kept]
  );
  const parameterIds = chosenIds ?? ownIds ?? remembered.data ?? NO_IDS;

  const parameters = useMemo(
    () => parameterList.filter((parameter) => parameterIds.includes(parameter.id)),
    [parameterList, parameterIds]
  );
  const applies = (parameter: BioMeasurementParameter, unit: BioProductionUnit) =>
    !parameter.unit_types?.length || parameter.unit_types.includes(unit.type);
  const unitOf = (id: number) => unitList.find((unit) => unit.id === id);
  const measurable = (unit: BioProductionUnit) =>
    parameters.some((parameter) => applies(parameter, unit));
  const taken = (parameter: BioMeasurementParameter, values: Record<number, string>) =>
    filled(values[parameter.id]);

  // The groups chosen, with the groups beneath them.
  const groupIds = useMemo(() => {
    const ids = new Set<number>(draft.groupIds);
    let grew = true;
    while (grew) {
      grew = false;
      (groupList ?? []).forEach((group) => {
        if (group.parent_id && ids.has(group.parent_id) && !ids.has(group.id)) {
          ids.add(group.id);
          grew = true;
        }
      });
    }

    return ids;
  }, [draft.groupIds, groupList]);

  // The units the readings are for: those picked, or those in the groups or kinds picked. A whole
  // group or kind only reaches the units that hold a batch now; a unit picked by name is always
  // taken.
  const inUse = (unit: BioProductionUnit) => (unit.open_batches ?? []).length > 0;
  const chosenUnits =
    target === 'group'
      ? unitList.filter(
          (unit) => !!unit.unit_group_id && groupIds.has(unit.unit_group_id) && inUse(unit)
        )
      : target === 'type'
        ? unitList.filter((unit) => draft.types.includes(unit.type) && inUse(unit))
        : draft.unitIds.map((id) => unitOf(id)).filter((unit): unit is BioProductionUnit => !!unit);
  const draftParameters = parameters.filter((parameter) =>
    chosenUnits.some((unit) => applies(parameter, unit))
  );
  const draftEntered = draftParameters.filter((parameter) => taken(parameter, draft.values));
  const draftInvalid = draftEntered.some((parameter) =>
    Number.isNaN(Number(draft.values[parameter.id]))
  );
  // Units the readings will go to: those that take at least one parameter typed, and are not
  // already on the list.
  const targets = chosenUnits.filter(
    (unit) =>
      !lines.some((line) => line.unitId === unit.id) &&
      draftEntered.some((parameter) => applies(parameter, unit))
  );
  const draftComplete = draftEntered.length > 0 && !draftInvalid && targets.length > 0;
  const draftDirty =
    draft.unitIds.length > 0 ||
    draft.groupIds.length > 0 ||
    draft.types.length > 0 ||
    Object.values(draft.values).some(filled);

  const clean = (unit: BioProductionUnit, values: Record<number, string>) =>
    Object.fromEntries(
      parameters
        .filter((parameter) => applies(parameter, unit) && taken(parameter, values))
        .map((parameter) => [parameter.id, values[parameter.id]])
    );

  // ---- Lines ----
  const addLine = (): Line[] | null => {
    if (!draftComplete) return null;
    const next = [
      ...lines,
      ...targets.map((unit) => ({ unitId: unit.id, values: clean(unit, draft.values) })),
    ];
    setLines(next);
    setDraft(emptyDraft);

    return next;
  };

  const editLine = (index: number) => {
    setTarget('unit');
    setDraft({
      unitIds: [lines[index].unitId],
      groupIds: [],
      types: [],
      values: lines[index].values,
    });
    setLines(lines.filter((_, i) => i !== index));
  };

  const removeLine = (index: number) => setLines(lines.filter((_, i) => i !== index));

  const readingsCount = lines.reduce((sum, line) => sum + Object.keys(line.values).length, 0);

  // ---- Save ----
  const throughOutbox = !record;

  const rememberParameters = () => {
    queryClient.setQueryData(rememberedKey, parameterIds);
    AsyncStorage.setItem(storageKey(farm.id), JSON.stringify(parameterIds)).catch(() => {
      // Remembering the choice is a convenience only.
    });
  };

  const save = useMutation({
    mutationFn: async (toSave: Line[]): Promise<SaveResult> => {
      const payload: MeasurementRoundPayload = {
        farm_id: farm.id,
        measured_at: measuredAt,
        reason: reason.trim() || undefined,
        entries: toSave.map((line) => ({
          unit_id: line.unitId,
          readings: Object.entries(line.values).map(([parameterId, value]) => ({
            parameter_id: Number(parameterId),
            value: Number(value),
          })),
        })),
      };

      if (record) {
        return { queued: false, data: await roundsApi.updateMeasurement(record.id, payload) };
      }

      const readings = toSave.reduce((sum, line) => sum + Object.keys(line.values).length, 0);
      const result = await outbox.submit<RoundSaved>({
        kind: ROUND_OUTBOX_KINDS.measurement,
        request: roundRequests.measurements(payload),
        summary: outboxSummary(
          'measurement',
          farm.name,
          format(text.messages.readingsSummary, { readings, units: toSave.length }),
          measuredAt
        ),
        context: { farmId: farm.id, farmName: farm.name },
        invalidate: measurementSaveKeys(organizationId),
        replaceId: outboxItem?.id,
      });

      return result.queued ? { queued: true } : { queued: false, data: result.data };
    },
    onSuccess: (result) => {
      onNotice(savedMessage(result));
      onClose();
      rememberParameters();
      // The outbox refreshes these itself once the server has the record.
      if (!throughOutbox) {
        measurementSaveKeys(organizationId).forEach(
          (queryKey) => void queryClient.invalidateQueries({ queryKey })
        );
      }
    },
    onError: (error) => {
      setFieldErrors(refusedFields(error));
      const refused = refusedLines(error);
      if (refused) {
        setRowErrors(byUnit(refused));
        setNotice(text.messages.nothingSaved);

        return;
      }
      setNotice(getErrorMessage(error, masters.failed));
    },
  });

  // Deviation (user decision, 2026-12-23): Save, "Add it and save" and "Save without it" send
  // one save at a time. Web's buttons could start a second save while the first was on its way
  // (two records from one form); here a tap during a save does nothing.
  const submit = async (toSave: Line[]) => {
    if (saving.current) return;
    saving.current = true;
    try {
      await save.mutateAsync(toSave);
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
    void submit(lines);
  };

  const canSave =
    lines.length + (draftComplete ? 1 : 0) > 0 && parameters.length > 0 && !save.isPending;

  // ---- Choices ----
  const unitOptions = unitList.filter(measurable).map((unit) => {
    const added = lines.some((line) => line.unitId === unit.id);

    return {
      value: unit.id,
      label: unit.name,
      disabled: added,
      hint: added ? text.messages.added : unitTypes[unit.type],
    };
  });

  // The kinds of unit the farm has, each with how many of its units could be measured.
  const typeOptions = (Object.keys(unitTypes) as (keyof typeof unitTypes)[])
    .map((key) => ({
      value: key,
      count: unitList.filter((unit) => unit.type === key && inUse(unit)).length,
    }))
    .filter((entry) => entry.count > 0)
    .map((entry) => ({
      value: entry.value,
      label: unitTypes[entry.value],
      hint: format(text.messages.unitsOfType, { count: entry.count }),
    }));

  const groupOptions = unitGroupOptions(groupList ?? []);

  // One value per parameter measured; a unit shows only the readings it was given.
  const columns: LineColumn<Line>[] = [
    {
      key: 'unit',
      label: text.labels.productionUnit,
      xs: 12,
      render: (line, index) => (
        <Text style={{ color: palette.textPrimary }}>
          <Text style={{ color: palette.textSecondary }}>{`${index + 1}. `}</Text>
          <Strong>{unitOf(line.unitId)?.name ?? ''}</Strong>
        </Text>
      ),
    },
    ...parameters.map((parameter) => ({
      key: `parameter-${parameter.id}`,
      label: parameterLabel(parameter),
      xs: 6 as const,
      render: (line: Line) => {
        if (!filled(line.values[parameter.id])) {
          return <Text style={[styles.faint, { color: palette.textPrimary }]}>{'—'}</Text>;
        }
        const status = statusOf(parameter, Number(line.values[parameter.id]));

        return (
          <Text
            style={[
              styles.reading,
              {
                color:
                  status === 'critical'
                    ? palette.error
                    : status === 'watch'
                      ? palette.warning
                      : palette.textPrimary,
              },
            ]}
          >
            {line.values[parameter.id]}
          </Text>
        );
      },
    })),
  ];

  const unavailable = isUnavailableOffline(parameterQuery) || isUnavailableOffline(unitQuery);
  // The saved copies' age: the older of the parameters and the units (0 when either is missing).
  const savedAt = Math.min(parameterQuery.dataUpdatedAt, unitQuery.dataUpdatedAt);
  const draftBackground = isDark ? 'rgba(33, 150, 243, 0.08)' : 'rgba(33, 19, 173, 0.04)';
  const loading = parameterQuery.isLoading || unitQuery.isLoading;
  // Refusals of a kept record that name no unit.
  const keptMessages = [
    ...(outboxItem?.error?.rowErrors ?? [])
      .filter((row) => row.unit_id == null)
      .map((row) => row.message),
    ...Object.entries(fieldErrors)
      .filter(([field]) => field !== 'measured_at')
      .map(([, message]) => message),
  ];
  const multiple =
    target === 'group'
      ? draft.groupIds.length > 0
      : target === 'type'
        ? draft.types.length > 0
        : draft.unitIds.length > 1;

  const title = record
    ? format(text.edit.measurement, { recordNo: record.recordNo })
    : outboxItem
      ? format(text.outbox.fixTitle, { title: text.new.measurement })
      : text.new.measurement;

  const sectionLabel = (label: string) => (
    <Text variant="labelSmall" style={[styles.section, { color: palette.textSecondary }]}>
      {label.toUpperCase()}
    </Text>
  );

  const targetPicker = () => {
    if (target === 'unit') {
      return (
        <BioMultiSelect
          label={text.labels.productionUnit}
          loading={unitQuery.isLoading}
          options={unitOptions.filter((option) => !option.disabled)}
          value={draft.unitIds}
          onChange={(value) =>
            setDraft({ unitIds: value.map(Number), groupIds: [], types: [], values: {} })
          }
        />
      );
    }
    if (target === 'type') {
      return (
        <BioMultiSelect
          label={text.labels.unitType}
          loading={unitQuery.isLoading}
          options={typeOptions}
          value={draft.types}
          onChange={(value) =>
            setDraft({ unitIds: [], groupIds: [], types: value.map(String), values: {} })
          }
        />
      );
    }

    return (
      <BioMultiSelect
        label={text.labels.unitGroup}
        loading={groupQuery.isLoading}
        options={groupOptions}
        value={draft.groupIds}
        onChange={(value) =>
          setDraft({ unitIds: [], groupIds: value.map(Number), types: [], values: {} })
        }
      />
    );
  };

  const readingField = (parameter: BioMeasurementParameter) => {
    const raw = draft.values[parameter.id] ?? '';
    const number = Number(raw);
    const invalid = filled(raw) && Number.isNaN(number);
    const status = filled(raw) && !invalid ? statusOf(parameter, number) : 'ok';
    const limits =
      status === 'critical'
        ? rangeText(parameter.critical_min, parameter.critical_max)
        : rangeText(parameter.watch_min, parameter.watch_max);
    const color =
      invalid || status === 'critical'
        ? palette.error
        : status === 'watch'
          ? palette.warning
          : undefined;
    const helper = invalid
      ? mp.validation.numberInvalid
      : status === 'critical'
        ? format(mp.messages.critical, { range: limits })
        : status === 'watch'
          ? format(mp.messages.watch, { range: limits })
          : undefined;
    const label = parameterLabel(parameter);

    return (
      <View key={parameter.id} style={styles.half}>
        <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>{label}</Text>
        <TextInput
          mode="outlined"
          outlineStyle={styles.outline}
          outlineColor={color ?? palette.divider}
          activeOutlineColor={color ?? palette.primary}
          textColor={palette.textPrimary}
          style={{ backgroundColor: palette.paper }}
          // Readings can be negative (a temperature), which the decimal pad cannot type.
          keyboardType="numbers-and-punctuation"
          accessibilityLabel={label}
          value={raw}
          error={invalid}
          onChangeText={(value) =>
            setDraft({ ...draft, values: { ...draft.values, [parameter.id]: cleanNumber(value) } })
          }
        />
        {helper ? (
          <HelperText type={invalid ? 'error' : 'info'} visible style={{ color }}>
            {helper}
          </HelperText>
        ) : null}
      </View>
    );
  };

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
            {[`${pendingSync.statuses.rejected}: ${outboxItem.error.message}`, ...keptMessages]
              .filter(Boolean)
              .join('\n')}
          </RoundNotice>
        ) : null}

        <OfflineDataNotice updatedAt={savedAt} />

        {sectionLabel(text.sections.details)}
        <RecordDateField
          label={text.labels.measuredAt}
          value={measuredAt}
          onChange={(value) => value && setMeasuredAt(value)}
          error={fieldErrors.measured_at}
        />
        <BioMultiSelect
          label={text.labels.parameters}
          loading={parameterQuery.isLoading}
          options={parameterList.map((parameter) => ({
            value: parameter.id,
            label: parameterLabel(parameter),
          }))}
          value={parameters.map((parameter) => parameter.id)}
          onChange={(value) => setChosenIds(value.map(Number))}
        />
        <PlainField label={text.labels.costNote} value={reason} onChangeText={setReason} />

        {loading ? <ProgressBar indeterminate color={palette.primary} /> : null}
        {unavailable ? (
          <EmptyState message={dictionary.offline.notAvailableOffline} />
        ) : parameters.length === 0 && !parameterQuery.isLoading ? (
          <RoundNotice severity="info">{text.messages.chooseParameters}</RoundNotice>
        ) : null}

        {parameters.length > 0 ? (
          <>
            {sectionLabel(text.sections.lines.measurement)}
            <View
              style={[
                styles.box,
                { borderColor: palette.divider, backgroundColor: draftBackground },
              ]}
            >
              <SegmentedButtons
                value={target}
                onValueChange={(value) => {
                  setTarget(value as Target);
                  setDraft(emptyDraft);
                }}
                buttons={[
                  { value: 'unit', label: text.labels.applyToUnit },
                  { value: 'group', label: text.labels.applyToGroup },
                  { value: 'type', label: text.labels.applyToType },
                ]}
              />
              {targetPicker()}
              {draftParameters.length > 0 ? (
                <View style={styles.readings}>{draftParameters.map(readingField)}</View>
              ) : null}
              <View style={styles.addRow}>
                <View style={styles.flex}>
                  {chosenUnits.length > 0 ? (
                    <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                      {text.messages.measureOnlyWhatYouTook}
                    </Text>
                  ) : null}
                  {multiple ? (
                    <Text
                      variant="bodySmall"
                      style={{
                        color:
                          targets.length || draftEntered.length === 0
                            ? palette.textSecondary
                            : palette.warning,
                      }}
                    >
                      {format(
                        chosenUnits.length === 0
                          ? text.messages.groupEmpty
                          : text.messages.groupWillReceive,
                        { count: targets.length, total: chosenUnits.length }
                      )}
                    </Text>
                  ) : null}
                </View>
                <IconButton
                  icon="check"
                  mode="outlined"
                  iconColor={palette.primary}
                  style={[
                    styles.button,
                    { borderColor: draftComplete ? palette.primary : palette.divider },
                  ]}
                  accessibilityLabel={text.messages.add}
                  disabled={!draftComplete}
                  onPress={() => addLine()}
                />
              </View>
            </View>

            {lines.length > 0 ? (
              <>
                <LineList<Line>
                  columns={columns}
                  rows={lines}
                  rowKey={(line) => line.unitId}
                  flagged={(line) => !!rowErrors[line.unitId]}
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
                    rowErrors[line.unitId] ? (
                      <View>
                        {rowErrors[line.unitId].map((message) => (
                          <Text key={message} variant="bodySmall" style={{ color: palette.error }}>
                            {`${unitOf(line.unitId)?.name ?? ''}: ${message}`}
                          </Text>
                        ))}
                      </View>
                    ) : null
                  }
                />
                <Text variant="titleMedium" style={[styles.total, { color: palette.textPrimary }]}>
                  {format(text.messages.readingsSummary, {
                    readings: readingsCount,
                    units: lines.length,
                  })}
                </Text>
              </>
            ) : null}
          </>
        ) : null}

        {Object.keys(rowErrors).length > 0 ? (
          <RoundNotice severity="error">{text.messages.nothingSaved}</RoundNotice>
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
              disabled={!draftComplete}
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
              disabled={lines.length === 0}
              onPress={() => {
                setShowWarning(false);
                setDraft(emptyDraft);
                void submit(lines);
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
  flex: { flex: 1, gap: 4 },
  section: { letterSpacing: 1, marginTop: 8, fontFamily: fonts.semiBold },
  box: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 12 },
  readings: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  half: { width: '50%', paddingHorizontal: 4 },
  fieldLabel: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  button: { margin: 0, width: 44, height: 44 },
  faint: { opacity: 0.4 },
  reading: { fontFamily: fonts.semiBold },
  total: { textAlign: 'right', fontFamily: fonts.semiBold },
  warningActions: { flexWrap: 'wrap' },
});
