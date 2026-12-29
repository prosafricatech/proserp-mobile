import type {
  Retirement,
  RetirementItem,
} from '../../../api/modules/processApproval/retirements/services';
import type { Palette } from '../../../theme/palette';

// getStatusChipColor() of RetirementsListItem / RetirementApprovalsTab: the label wins when it
// names a known state; 'default' is an outlined chip.
export function retirementStatusColor(
  status: string | undefined,
  statusLabel: string | undefined,
  palette: Palette
): string | null {
  const normalizedStatus = String(status || '').toLowerCase();
  const normalizedLabel = String(statusLabel || '').toLowerCase();
  const labelHasPriority = ['reject', 'approved', 'complete', 'hold', 'pending', 'wait'].some(
    (word) => normalizedLabel.includes(word)
  );
  const source = labelHasPriority ? normalizedLabel : normalizedStatus;
  if (source.includes('reject')) return palette.error;
  if (source.includes('approved') || source.includes('complete')) return palette.success;
  if (source.includes('hold')) return palette.info;
  if (source.includes('pending') || source.includes('wait')) return palette.warning;
  return null;
}

// A three-letter ISO code, or null (RetirementApprovalsTab's normalizedCurrencyCode).
export const retirementCurrency = (retirement?: Retirement | null) => {
  const code = String(
    retirement?.currency?.code ||
      retirement?.currency_code ||
      retirement?.imprest_approval?.requisition?.currency?.code ||
      retirement?.requisition?.currency?.code ||
      ''
  )
    .trim()
    .toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : null;
};

export const formatRetirementAmount = (value: number, currencyCode: string | null) =>
  currencyCode
    ? value.toLocaleString('en-US', { style: 'currency', currency: currencyCode })
    : value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const amountOf = (item: RetirementItem) =>
  Number.isFinite(Number(item?.amount)) ? Number(item.amount) : 0;

export const retirementTotal = (retirement: Retirement) =>
  Number.isFinite(Number(retirement.amount))
    ? Number(retirement.amount)
    : (retirement.items ?? []).reduce((sum, item) => sum + amountOf(item), 0);

export const totalRetired = (retirement: Retirement) =>
  (retirement.items ?? []).reduce((sum, item) => sum + amountOf(item), 0);

// getItemSource(): "Imprest ledger (expense ledger)" or "Product @ Store".
export const itemSource = (retirement: Retirement, item: RetirementItem) => {
  if (item?.ledger) return `${retirement.ledger?.name || '-'} (${item.ledger?.name || '-'})`;
  return `${item?.product?.item_name || item?.product?.name || '-'} @ ${item?.store?.name || '-'}`;
};
