import { useQuery } from '@tanstack/react-query';
import React, { useMemo } from 'react';
import { ProgressBar } from 'react-native-paper';
import {
  extractLedgers,
  ledgersApi,
  type LedgerOption,
} from '../../api/modules/accounts/ledgers/services';
import { useAuth } from '../../auth/AuthProvider';
import { dictionary } from '../../i18n';
import { useAppTheme } from '../../theme/ThemeProvider';
import { SelectInput, type SelectOption } from './SelectField';

// Web LedgerSelect accepts ledger ids or ledger objects in allowedLedgers/notAllowedLedgers.
type LedgerRef = number | { id: number };

export type LedgerFilters = {
  allowedGroups?: string[];
  notAllowedGroups?: string[];
  allowedLedgers?: LedgerRef[];
  notAllowedLedgers?: LedgerRef[];
};

const NO_LEDGERS: LedgerOption[] = [];

// The chart of accounts (GET /accounts/ledgerOptions), web LedgerSelectProvider's
// ['ledgerOptions', 'stakeholders'] query. Every module shares this key, so the tree is fetched
// once per organization. After creating or editing a ledger, invalidate every key that ends with
// 'ledgerOptions' (see QuickAddLedger).
export const ledgerOptionsKey = (organizationId: number | string | undefined) => [
  'accounts',
  organizationId,
  'ledgerOptions',
];

const toId = (entry: LedgerRef) => (typeof entry === 'number' ? entry : entry.id);

// Port of LedgerSelectProvider.extractLedgers as a hook: the ledgers a LedgerSelect with these
// filters offers. Use it directly for multi-select pickers or custom option rows.
export function useLedgerSelectOptions(filters: LedgerFilters = {}, enabled = true) {
  const { authOrganization } = useAuth();
  const query = useQuery({
    queryKey: ledgerOptionsKey(authOrganization?.organization.id),
    queryFn: () => ledgersApi.options(),
    enabled,
    // Web caches the tree for 5 minutes.
    staleTime: 5 * 60 * 1000,
  });

  // Callers usually pass inline arrays; a string key keeps the memo stable between renders.
  const filterKey = JSON.stringify([
    filters.allowedGroups ?? [],
    filters.notAllowedGroups ?? [],
    (filters.allowedLedgers ?? []).map(toId),
    (filters.notAllowedLedgers ?? []).map(toId),
  ]);

  const ledgers = useMemo(() => {
    if (!query.data) return NO_LEDGERS;
    const [allowedGroups, notAllowedGroups, allowedLedgerIds, notAllowedLedgerIds] = JSON.parse(
      filterKey
    ) as [string[], string[], number[], number[]];
    return extractLedgers(query.data, {
      allowedGroups,
      notAllowedGroups,
      allowedLedgerIds,
      notAllowedLedgerIds,
    });
  }, [query.data, filterKey]);

  return {
    ledgers,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}

// Web getOptionLabel: "Name (USD)" when the ledger has its own currency and showCurrency is on.
export const ledgerLabel = (
  ledger: Pick<LedgerOption, 'name' | 'currency'>,
  showCurrency = true
) => (showCurrency && ledger.currency ? `${ledger.name} (${ledger.currency.code})` : ledger.name);

// Web renderOption + filter stringify: the list shows "#code"; search also matches the code and
// the currency code and name.
export const ledgerSelectOption = (ledger: LedgerOption, showCurrency = true): SelectOption => ({
  value: String(ledger.id),
  label: ledgerLabel(ledger, showCurrency),
  description: ledger.code ? `#${ledger.code}` : undefined,
  keywords: [ledger.code, ledger.currency?.code, ledger.currency?.name].filter(Boolean).join(' '),
});

type Props = LedgerFilters & {
  label?: string;
  // The selected ledger's id.
  value: number | string | null | undefined;
  onChange: (ledger: LedgerOption | null) => void;
  // Web addedLedger: a ledger just created with QuickAddLedger. It is offered even when it falls
  // outside the filters, and the caller selects it.
  addedLedger?: LedgerOption | null;
  showCurrency?: boolean;
  error?: string;
  disabled?: boolean;
  icon?: string;
};

// Port of live-repo accounts/ledgers/forms/LedgerSelect.tsx (single select) on top of
// SelectInput. For web's `multiple` mode, build a multi-select from useLedgerSelectOptions.
export default function LedgerSelect({
  label = dictionary.accounts.forms.ledgers.select.label,
  value,
  onChange,
  addedLedger = null,
  showCurrency = true,
  error,
  disabled,
  icon,
  ...filters
}: Props) {
  const { palette } = useAppTheme();
  const { ledgers, isLoading } = useLedgerSelectOptions(filters);

  const choices = useMemo(
    () =>
      addedLedger && !ledgers.some((ledger) => ledger.id === addedLedger.id)
        ? [...ledgers, addedLedger]
        : ledgers,
    [ledgers, addedLedger]
  );
  const options = useMemo(
    () => choices.map((ledger) => ledgerSelectOption(ledger, showCurrency)),
    [choices, showCurrency]
  );

  return (
    <>
      <SelectInput
        label={label}
        icon={icon}
        options={options}
        value={value === null || value === undefined ? '' : String(value)}
        error={error}
        disabled={disabled}
        onChange={(option) =>
          onChange(choices.find((ledger) => String(ledger.id) === option.value) ?? null)
        }
      />
      {isLoading ? <ProgressBar indeterminate color={palette.primary} /> : null}
    </>
  );
}
