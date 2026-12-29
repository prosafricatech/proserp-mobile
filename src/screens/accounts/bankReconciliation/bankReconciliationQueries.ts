import { isAxiosError } from 'axios';

type OrganizationId = string | number | undefined;

// Web's flat bank reconciliation query keys, scoped by organization like every accounts key.
export const bankReconciliationKeys = {
  all: (organizationId: OrganizationId) => ['accounts', organizationId, 'bankReconciliation'],
  // Web ['bank-accounts-list'].
  bankAccounts: (organizationId: OrganizationId) => [
    ...bankReconciliationKeys.all(organizationId),
    'bankAccounts',
  ],
  // Web ['reconciliation-statement-bank-accounts'] (the report's account picker). It sits under
  // the list key so a saved or deleted account refreshes it too.
  bankAccountOptions: (organizationId: OrganizationId) => [
    ...bankReconciliationKeys.bankAccounts(organizationId),
    'options',
  ],
  // Web ['bank-account-eligible-ledgers'].
  eligibleLedgers: (organizationId: OrganizationId) => [
    ...bankReconciliationKeys.all(organizationId),
    'eligibleLedgers',
  ],
  // Web ['banks-list'].
  banks: (organizationId: OrganizationId) => [
    ...bankReconciliationKeys.all(organizationId),
    'banks',
  ],
  // One bank account's workspace and statement list; invalidating it refreshes both.
  account: (organizationId: OrganizationId, bankAccountId: number) => [
    ...bankReconciliationKeys.all(organizationId),
    'account',
    bankAccountId,
  ],
  // Web ['bank-reconciliation-workspace', bankAccountId] (+ the chosen statement id).
  workspace: (organizationId: OrganizationId, bankAccountId: number) => [
    ...bankReconciliationKeys.account(organizationId, bankAccountId),
    'workspace',
  ],
  // Web ['bank-statements-list', bankAccountId].
  statements: (organizationId: OrganizationId, bankAccountId: number) => [
    ...bankReconciliationKeys.account(organizationId, bankAccountId),
    'statements',
  ],
};

// The Reconciliation Statement report (web ['reconciliation-statement', submitted, view]), under
// the shared reports prefix ['accounts', orgId, 'reports', '<reportId>', params].
export const reconciliationStatementKey = (organizationId: OrganizationId) => [
  'accounts',
  organizationId,
  'reports',
  'reconciliationStatement',
];

// The Transactions list (S1). Posting, cancelling or deleting a transaction from the workspace
// refreshes it, like every other transaction mutation.
export const transactionsKey = (organizationId: OrganizationId) => [
  'accounts',
  organizationId,
  'transactions',
];

// Web `err?.response?.data?.message || '<fallback>'`, the error text of the workspace actions.
export const responseMessage = (error: unknown, fallback: string): string => {
  if (!isAxiosError(error)) return fallback;
  const data = error.response?.data as { message?: unknown } | undefined;
  return typeof data?.message === 'string' && data.message ? data.message : fallback;
};
