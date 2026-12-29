import { dictionary } from '../../../../i18n';

// Port of live-repo accounts/bankReconciliation/reconciliation/journal-display.ts.

export type JournalLike = {
  description?: string | null;
  voucher_no?: string | null;
  counterparty?: string | null;
  is_scheduled?: boolean;
};

// Whether the journal's own description already spells out its voucher number, in which case
// showing voucher_no next to it would repeat the same text.
export const descriptionIncludesVoucher = (journal?: JournalLike | null): boolean =>
  !!journal?.voucher_no &&
  !!journal.description?.toLowerCase().includes(journal.voucher_no.toLowerCase());

// The identifying parts of a journal (a recurring mark, voucher number, counterparty,
// description), with the voucher number dropped when the description already contains it.
export const journalDisplayParts = (journal?: JournalLike | null): string[] => {
  if (!journal) return [];
  const parts = [
    journal.is_scheduled ? dictionary.accountsExtra.journalsRecurring.recurringTag.label : null,
    descriptionIncludesVoucher(journal) ? null : journal.voucher_no,
    journal.counterparty,
    journal.description,
  ];
  return parts.filter((part): part is string => !!part);
};
