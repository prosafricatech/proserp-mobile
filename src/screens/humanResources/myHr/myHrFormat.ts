import type { Palette } from '../../../theme/palette';

// Helpers copied from live-repo MyHrProfile.tsx / MyHrContractsListItem.tsx.

// "full_time" -> "Full Time"
export const formatLabel = (value?: string | null) => {
  if (!value) return '';
  return value
    .replace(/_/g, ' ')
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
};

export const formatMoney = (value?: number | null) =>
  value || value === 0
    ? Number(value).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : undefined;

export const capitalize = (value?: string | null) =>
  value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : undefined;

// Web: active -> success, terminated -> default, anything else -> warning.
export const contractStatusColor = (status: string | undefined, palette: Palette) => {
  switch ((status || '').toLowerCase()) {
    case 'active':
      return palette.success;
    case 'terminated':
      return palette.textSecondary;
    default:
      return palette.warning;
  }
};
