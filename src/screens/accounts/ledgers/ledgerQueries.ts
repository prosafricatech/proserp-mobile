import type { QueryClient } from '@tanstack/react-query';
import { organizationUsersKey } from '../../../components/form/UsersSelector';
import { ledgerGroupsKey } from '../ledgerGroups/useLedgerGroupOptions';

type OrganizationId = number | string | undefined;

// Web ['ledgers-list'] (the Ledgers page). The list adds its keyword after this prefix.
export const ledgersKey = (organizationId: OrganizationId) => [
  'accounts',
  organizationId,
  'ledgers',
];

// Web LedgerForm's GET opening_balance_journal (kept under the list key so a ledger update
// refreshes it too).
export const openingBalanceJournalKey = (organizationId: OrganizationId, ledgerId: number) => [
  ...ledgersKey(organizationId),
  'openingBalanceJournal',
  ledgerId,
];

// Web ['user-ledgers-list'].
export const userLedgersKey = (organizationId: OrganizationId) => [
  'accounts',
  organizationId,
  'userLedgers',
];

const endsWith = (organizationId: OrganizationId, last: string) => ({
  predicate: (query: { queryKey: readonly unknown[] }) =>
    query.queryKey.includes(organizationId) && query.queryKey.at(-1) === last,
});

// After a ledger or a ledger group changes: the Ledgers list, the ledger group tree and options,
// and every ledger picker (mobile keeps ledger options per module, under keys ending in
// 'ledgerOptions').
export function invalidateLedgerQueries(queryClient: QueryClient, organizationId: OrganizationId) {
  void queryClient.invalidateQueries({ queryKey: ledgersKey(organizationId) });
  void queryClient.invalidateQueries({ queryKey: ledgerGroupsKey(organizationId) });
  void queryClient.invalidateQueries(endsWith(organizationId, 'ledgerOptions'));
}

// Web link/unlink refresh ['my-ledgers'] (the requisition and imprest retirement forms), ['users']
// and ['user-ledgers-list'].
export function invalidateUserLedgerQueries(
  queryClient: QueryClient,
  organizationId: OrganizationId
) {
  void queryClient.invalidateQueries(endsWith(organizationId, 'myLedgers'));
  void queryClient.invalidateQueries({ queryKey: organizationUsersKey(organizationId) });
  void queryClient.invalidateQueries({ queryKey: userLedgersKey(organizationId) });
}
