// Port of the number helpers live-repo bioProduction/rounds/RoundView.tsx, RoundForm.tsx,
// roundExport.ts and RoundListItem.tsx (roundSummary) each declare: money with two decimals,
// quantities with as many decimals as they need, and the sentence a record shows in the list.

import type { RoundRecord } from '../../../api/modules/bioProduction/types';
import { format } from '../../../i18n';

type Amount = number | string | null | undefined;

/**
 * Money with two decimals; `empty` for a figure the server left out (web RoundView '—', the
 * export '').
 */
export const money = (value: Amount, empty = '—') =>
  value == null
    ? empty
    : Number(value).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

/** A quantity with up to `digits` decimals (web `num`). */
export const num = (value: Amount, digits = 2, empty = '—') =>
  value == null
    ? empty
    : Number(value).toLocaleString(undefined, { maximumFractionDigits: digits });

/** A quantity typed on the form, with up to four decimals (web RoundForm `figure`). */
export const figure = (value: number) =>
  value.toLocaleString(undefined, { maximumFractionDigits: 4 });

/** The sentence a record shows in the list, e.g. "Grower Feed 4mm: 480 Kg to 12 units". */
export const roundSummary = (record: RoundRecord, template: string) =>
  format(template, {
    product: record.product?.name ?? '',
    quantity: Number(record.total_quantity ?? 0).toLocaleString(undefined, {
      minimumFractionDigits: record.kind === 'cost' ? 2 : 0,
      maximumFractionDigits: 2,
    }),
    unit: record.measurement_unit?.symbol ?? '',
    count: String(record.lines_count),
  });
