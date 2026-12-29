// Helpers shared by the payroll-period screens (web PayrollPeriodsListItem constants).
import { dictionary } from '../../../i18n';
import type { Palette } from '../../../theme/palette';

const t = dictionary.hr.payrollPeriods;

export const MONTH_KEYS = [
  '',
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
] as const;

export const monthLabel = (month: number) =>
  (t.common.months as Record<string, string>)[MONTH_KEYS[month]] || String(month);

export const periodStatusLabel = (status?: string | null) => {
  const value = status || 'active';
  return (t.common.status as Record<string, string>)[value.toLowerCase()] || value;
};

// Web statusColor(): MUI chip colour per period status.
export const periodStatusColor = (palette: Palette, status?: string | null) => {
  switch (status?.toLowerCase()) {
    case 'paid':
    case 'finalized':
    case 'approved':
      return palette.success;
    case 'submitted':
    case 'processing':
      return palette.warning;
    case 'rejected':
    case 'cancelled':
      return palette.error;
    default:
      return palette.textSecondary;
  }
};

export const periodQueryKey = (organizationId?: number | string) =>
  ['humanResources', organizationId, 'payrollPeriods'] as const;
