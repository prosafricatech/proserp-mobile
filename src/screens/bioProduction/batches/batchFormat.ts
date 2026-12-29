// Port of the number helpers at the top of live-repo bioProduction/batches/BatchTables.tsx:
// money (two decimals, no currency symbol) and num, shared by the batch tabs, the summary and
// the dialogs.

/** An amount with two decimals, or a dash when there is none. */
export const money = (value: number | string | null | undefined) =>
  value == null
    ? '—'
    : Number(value).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

/** A figure with up to `digits` decimals, or a dash when there is none. */
export const num = (value: number | string | null | undefined, digits = 2) =>
  value == null ? '—' : Number(value).toLocaleString(undefined, { maximumFractionDigits: digits });
