import dayjs from 'dayjs';

// Port of live-repo accounts/bankReconciliation/reconciliation/date-format.ts, plus the
// formatAmount every reconciliation file defines on web.

// The one date format used across bank reconciliation: dd/mm/yyyy, matching how dates are
// written here (and how bank statements are imported).
export const formatDate = (date: string | Date | null | undefined): string =>
  date ? dayjs(date).format('DD/MM/YYYY') : '';

// Calendar-day gap between a book entry's date and the statement line it is matched to:
// positive when the book entry is earlier (bank settled late), negative when it is later, null
// when either date is missing. Calendar days only, so a same-day match reads as 0.
export const daysBetween = (
  bookDate: string | Date | null | undefined,
  statementDate: string | Date | null | undefined
): number | null =>
  bookDate && statementDate
    ? dayjs(statementDate).startOf('day').diff(dayjs(bookDate).startOf('day'), 'day')
    : null;

export const formatAmount = (amount: number | null | undefined) =>
  Number(amount ?? 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
