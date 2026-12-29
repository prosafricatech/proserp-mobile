import { useAuth } from '../../../auth/AuthProvider';

type OrganizationId = number | string | undefined;

// Query keys of the recurring schedules. Web uses ['recurringTransactions', params] for the list
// and ['recurringTransaction', id] for one schedule; mobile scopes both by organization under one
// prefix, so the transaction forms (and Repeat) refresh the list by invalidating `all`.
export const recurringKeys = {
  all: (organizationId: OrganizationId) =>
    ['accounts', organizationId, 'recurringTransactions'] as const,
  list: (organizationId: OrganizationId) =>
    ['accounts', organizationId, 'recurringTransactions', 'list'] as const,
  detail: (organizationId: OrganizationId, id: number) =>
    ['accounts', organizationId, 'recurringTransactions', 'detail', id] as const,
};

// Every create, update, delete, cancel or reverse of a payment, receipt, transfer or journal
// refreshes the transactions list (web ['transactions']).
export const transactionsKey = (organizationId: OrganizationId) =>
  ['accounts', organizationId, 'transactions'] as const;

export function useRecurringKeys() {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  return {
    all: recurringKeys.all(organizationId),
    list: recurringKeys.list(organizationId),
    detail: (id: number) => recurringKeys.detail(organizationId, id),
    transactions: transactionsKey(organizationId),
  };
}
