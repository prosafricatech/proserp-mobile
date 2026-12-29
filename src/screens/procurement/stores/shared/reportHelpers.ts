import type { Organization } from '../../../../auth/types';

// Helpers shared by the store reports (stock report, item movement, stock movement).

// Web on-screen tables and PDFs paint headers in the organization's colors.
export const reportColors = (organization?: Organization | null) => ({
  main: organization?.settings?.main_color || '#2113AD',
  light: organization?.settings?.light_color || '#bec5da',
  contrast: organization?.settings?.contrast_text || '#FFFFFF',
});

// Port of live-repo helpers reportCostCentersToShow: no cost center list on the report when
// nothing was picked or the pick covers every cost center the user can access.
export function reportCostCentersToShow<T>(selected?: T[] | null, accessible?: unknown[] | null) {
  if (!Array.isArray(selected) || selected.length === 0) return [];
  if (Array.isArray(accessible) && selected.length >= accessible.length) return [];
  return selected;
}

// Port of live-repo helpers/stock-movement-helpers getEmptyMovementKeys: movement columns that
// can be hidden when no row moved anything. Opening and closing balances always stay.
const OPTIONAL_MOVEMENT_FIELDS = {
  purchaseReceived: 'quantity_received',
  produced: 'quantity_produced',
  transferIn: 'quantity_transferred_in',
  transferOut: 'quantity_transferred_out',
  stockGain: 'stock_gain',
  stockLoss: 'stock_loss',
  consumed: 'quantity_consumed',
  sold: 'quantity_sold',
} as const;

export type MovementColumnKey = keyof typeof OPTIONAL_MOVEMENT_FIELDS;

export const getEmptyMovementKeys = (movements?: Record<string, unknown>[] | null): Set<string> =>
  new Set(
    Object.entries(OPTIONAL_MOVEMENT_FIELDS)
      .filter(([, field]) =>
        (movements || []).every((movement) => !parseFloat(String(movement[field] || 0)))
      )
      .map(([key]) => key)
  );

// Web parseFloat on backend quantities that may arrive as strings.
export const parseQuantity = (value: unknown) => parseFloat(value as string);

// value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const fixed2 = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// value.toLocaleString('en-US', { maximumFractionDigits: digits })
export const upTo = (value: number, digits: number) =>
  value.toLocaleString('en-US', { maximumFractionDigits: digits });

// value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 4 })
export const quantity4 = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 4 });

// Page sizes in points for expo-print (web @react-pdf <Page size orientation>).
export const PRINT_SIZES = {
  a4Portrait: { width: 595, height: 842 },
  a4Landscape: { width: 842, height: 595 },
  a3Landscape: { width: 1191, height: 842 },
} as const;
