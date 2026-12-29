// Port of recordFacts and recordTable in live-repo bioProduction/rounds/roundExport.ts: a saved
// record as [label, value] facts and as a table of text cells. The PDF document (roundHtml.ts)
// and the Excel file (lib/excel/exporters/bioRound.ts) both read the record through these, so
// they show the same columns. Pure: no React, no exceljs.

import type {
  BioInputType,
  MeasurementStatus,
  RoundLine,
  RoundRecord,
} from '../../../api/modules/bioProduction/types';
import type { Dictionary } from '../../../i18n';
import { stamp } from '../shared/dateTime';
import { fromGrams, normalizeUnit } from '../shared/weightUnit';
import { money, num } from './roundFormat';

export type RoundsText = Dictionary['bioProduction']['rounds'];
export type InputTypeLabels = Record<BioInputType, string>;
export type ReadingLabels = Record<MeasurementStatus, string>;

/** The facts shown above the lines of a record, as [label, value] pairs with empty ones dropped. */
export const recordFacts = (
  record: RoundRecord,
  text: RoundsText,
  inputTypes: InputTypeLabels
): [string, string][] =>
  (
    [
      [text.labels.farm, record.farm?.name],
      [text.labels.dateTime, stamp(record.record_date)],
      [text.labels.type, record.input_type ? inputTypes[record.input_type] : undefined],
      [text.labels.reason, record.reason],
      [text.labels.store, record.store?.name],
      [text.labels.product, record.product?.name],
      [text.labels.unit, record.measurement_unit?.symbol ?? record.measurement_unit?.name],
      [text.labels.causeAll, record.cause],
      [text.labels.ledger, record.ledger?.name],
      // The server leaves the rate out for someone who may not see money.
      [text.labels.rate, record.rate != null ? money(record.rate, '') : undefined],
      [text.labels.creator, record.creator?.name],
    ] as [string, string | null | undefined][]
  ).filter((pair): pair is [string, string] => !!pair[1]);

/** Column headings and each line's cells, in the order the record is read on screen. */
export type RecordTable = { head: string[]; rows: string[][]; numeric: boolean[] };

/**
 * Takes out the last `count` columns when they hold nothing: the server leaves money out for
 * those who may not see it.
 */
const withoutEmptyMoney = (table: RecordTable, count: number): RecordTable => {
  const first = table.head.length - count;
  if (
    table.rows.length === 0 ||
    table.rows.some((row) => row.slice(first).some((cell) => cell !== ''))
  ) {
    return table;
  }

  return {
    head: table.head.slice(0, first),
    rows: table.rows.map((row) => row.slice(0, first)),
    numeric: table.numeric.slice(0, first),
  };
};

export const recordTable = (
  record: RoundRecord,
  text: RoundsText,
  readings: ReadingLabels
): RecordTable => {
  const table = buildRecordTable(record, text, readings);
  const moneyColumns =
    record.kind === 'cost' ? 2 : ['feeding', 'harvest', 'produce'].includes(record.kind) ? 1 : 0;

  return withoutEmptyMoney(table, moneyColumns);
};

const buildRecordTable = (
  record: RoundRecord,
  text: RoundsText,
  readings: ReadingLabels
): RecordTable => {
  const lines = record.lines ?? [];
  const symbol = record.measurement_unit?.symbol ?? '';
  const head = [text.labels.productionUnit, text.labels.batch, text.labels.stage];
  const lead = (line: RoundLine) => [line.unit?.name ?? '', line.batchNo, line.stage?.name ?? ''];

  if (record.kind === 'feeding') {
    return {
      head: [...head, `${text.labels.quantity}${symbol ? ` (${symbol})` : ''}`, text.labels.cost],
      rows: lines.map((line) => [...lead(line), num(line.quantity, 5, ''), num(line.cost, 2, '')]),
      numeric: [false, false, false, true, true],
    };
  }
  if (record.kind === 'activity') {
    return {
      head: [...head, text.activity.activity, text.activity.remarks],
      rows: lines.map((line) => [...lead(line), line.activity ?? '', line.remarks ?? '']),
      numeric: [false, false, false, false, false],
    };
  }
  if (record.kind === 'measurement') {
    return {
      head: [
        text.labels.productionUnit,
        text.labels.parameter,
        text.labels.value,
        text.labels.reading,
      ],
      rows: lines.map((line) => [
        line.unit?.name ?? '',
        line.parameter?.name ?? '',
        [num(line.value, line.parameter?.decimals ?? 2, ''), line.parameter?.unit_label ?? '']
          .join(' ')
          .trim(),
        // Web writes the status code itself ("watch"); mobile writes its translated name.
        readings[line.status ?? 'ok'],
      ]),
      numeric: [false, false, true, false],
    };
  }
  if (record.kind === 'harvest') {
    return {
      head: [...head, text.labels.harvested, text.labels.received, text.labels.cost],
      rows: lines.map((line) => [
        ...lead(line),
        num(line.quantity, 0, ''),
        num(line.product_quantity, 5, ''),
        money(line.cost, ''),
      ]),
      numeric: [false, false, false, true, true, true],
    };
  }
  if (record.kind === 'produce') {
    return {
      head: [...head, text.labels.collected, text.labels.cost],
      rows: lines.map((line) => [...lead(line), num(line.quantity, 5, ''), money(line.cost, '')]),
      numeric: [false, false, false, true, true],
    };
  }
  if (record.kind === 'cost') {
    return {
      head: [...head, text.labels.quantity, text.labels.rate, text.labels.amount],
      rows: lines.map((line) => [
        ...lead(line),
        num(line.quantity, 5, ''),
        money(line.rate, ''),
        money(line.amount, ''),
      ]),
      numeric: [false, false, false, true, true, true],
    };
  }
  if (record.kind === 'mortality') {
    return {
      head: [...head, text.labels.died, text.labels.cause],
      rows: lines.map((line) => [...lead(line), num(line.quantity, 0, ''), line.cause ?? '']),
      numeric: [false, false, false, true, false],
    };
  }

  return {
    head: [...head, text.labels.sampleSize, text.labels.averageWeight],
    rows: lines.map((line) => [
      ...lead(line),
      num(line.sample_size, 0, ''),
      [
        num(fromGrams(Number(line.average_weight_g), line.weight_unit), 4, ''),
        normalizeUnit(line.weight_unit),
      ].join(' '),
    ]),
    numeric: [false, false, false, true, true],
  };
};

/** The file name web gives the record's PDF and Excel file ("BR-12/2026" → "BR-12-2026"). */
export const recordFileName = (record: RoundRecord) => record.recordNo.replace('/', '-');
