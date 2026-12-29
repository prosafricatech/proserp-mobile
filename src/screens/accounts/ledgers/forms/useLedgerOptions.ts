import { useMemo } from 'react';
import {
  ledgerSelectOption,
  useLedgerSelectOptions,
} from '../../../../components/form/LedgerSelect';
import type { SelectOption } from '../../../../components/form/SelectField';

// Ledger choices for forms that keep a ledger id in react-hook-form and render a SelectField
// (web LedgerSelect with allowedGroups, e.g. ['Expenses']). An empty list offers every ledger.
export function useLedgerOptions(allowedGroups: string[], enabled: boolean): SelectOption[] {
  const { ledgers } = useLedgerSelectOptions({ allowedGroups }, enabled);
  return useMemo(() => ledgers.map((ledger) => ledgerSelectOption(ledger)), [ledgers]);
}
