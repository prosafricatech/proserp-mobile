// Mobile helpers the depreciation run screens share: web's `fmt` (two decimals), the period and
// month labels, the sums and the document's file name (live-repo assets/depreciationRuns/*).

import dayjs from 'dayjs';
import type { AssetAmount } from '../../../api/modules/assets/types';

/**
 * Web fmt: grouped en-US with two decimals. Mobile converts with Number() first, as Laravel
 * decimals may arrive as strings; a missing amount shows 0.00 like web.
 */
export const fmt = (amount?: AssetAmount | null) =>
  Number(amount ?? 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/** Web dayjs(run.period_start).format('MMMM YYYY'), e.g. "October 2026". */
export const periodLabel = (periodStart?: string | null) =>
  dayjs(periodStart ?? undefined).format('MMMM YYYY');

/** Web monthLabel (the auto-run dialog): a YYYY-MM month as "MMMM YYYY", '-' without one. */
export const monthLabel = (month?: string | null) =>
  month ? dayjs(`${month}-01`).format('MMMM YYYY') : '-';

/** Web's totals (sum + amount ?? 0), with Number() so string decimals add up. */
export function sumAmounts<T>(
  items: T[] | null | undefined,
  amount: (item: T) => AssetAmount | null | undefined
) {
  return (items ?? []).reduce((sum, item) => sum + Number(amount(item) ?? 0), 0);
}

/** Web's PDF and Excel name: "Depreciation Run - October 2026" (+ .pdf / .xlsx). */
export const runFileName = (periodStart?: string | null) =>
  `Depreciation Run - ${periodLabel(periodStart)}`;

/** The month field holds a month's first day (YYYY-MM-DD); web sends and stores YYYY-MM. */
export const monthToDay = (month: string) => (month ? `${month}-01` : null);
export const dayToMonth = (day: string | null) => (day ? dayjs(day).format('YYYY-MM') : '');
