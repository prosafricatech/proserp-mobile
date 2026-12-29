import dayjs from 'dayjs';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';

// Shared pieces of Accounts > Transactions: the list types and their permission gates (web
// TransactionsList / TransactionsTypeSelector / TransactionsActionTail), the transaction date
// bounds the forms and cancel dialogs use, and query keys. Receipts, transfers and journals reuse
// them.

type OrgId = number | string | undefined;

// ['accounts', organizationId, 'transactions', ...]: every create, update, delete, cancel,
// reversal, cost-center or attachment change invalidates `all` (web ['transactions']).
export const transactionKeys = {
  all: (organizationId: OrgId) => ['accounts', organizationId, 'transactions'],
  // ProsRqList appends { keyword, filters }.
  list: (organizationId: OrgId, type: TransactionListType) => [
    'accounts',
    organizationId,
    'transactions',
    type,
  ],
  payment: (organizationId: OrgId, paymentId: number) => [
    'accounts',
    organizationId,
    'payment',
    paymentId,
  ],
};

export type TransactionListType =
  'payments' | 'receipts' | 'journal_vouchers' | 'transfers' | 'debit' | 'credit';

export const TRANSACTION_LIST_TYPES: TransactionListType[] = [
  'payments',
  'receipts',
  'journal_vouchers',
  'transfers',
  'debit',
  'credit',
];

const ACCOUNTS_TRANSACTIONS_ACCESS = [
  PERMISSIONS.ACCOUNTS_TRANSACTIONS_READ,
  PERMISSIONS.ACCOUNTS_TRANSACTIONS_CREATE,
  PERMISSIONS.ACCOUNTS_TRANSACTIONS_DELETE,
  PERMISSIONS.ACCOUNTS_TRANSACTIONS_EDIT,
];

const PAYMENTS_ACCESS = [
  PERMISSIONS.PAYMENTS_READ,
  PERMISSIONS.PAYMENTS_CREATE,
  PERMISSIONS.PAYMENTS_EDIT,
  PERMISSIONS.PAYMENTS_DELETE,
];
const RECEIPTS_ACCESS = [
  PERMISSIONS.RECEIPTS_READ,
  PERMISSIONS.RECEIPTS_EDIT,
  PERMISSIONS.RECEIPTS_CREATE,
  PERMISSIONS.RECEIPTS_DELETE,
];
const JOURNAL_VOUCHERS_ACCESS = [
  PERMISSIONS.JOURNAL_VOUCHERS_READ,
  PERMISSIONS.JOURNAL_VOUCHERS_CREATE,
  PERMISSIONS.JOURNAL_VOUCHERS_DELETE,
  PERMISSIONS.JOURNAL_VOUCHERS_EDIT,
];
const FUND_TRANSFERS_ACCESS = [
  PERMISSIONS.FUND_TRANSFERS_READ,
  PERMISSIONS.FUND_TRANSFERS_CREATE,
  PERMISSIONS.FUND_TRANSFERS_DELETE,
  PERMISSIONS.FUND_TRANSFERS_EDIT,
];

// Web TransactionsList availableTypes: a type is listed when the user holds any of these.
export const TRANSACTION_TYPE_PERMISSIONS: Record<TransactionListType, string[]> = {
  payments: [...ACCOUNTS_TRANSACTIONS_ACCESS, ...PAYMENTS_ACCESS],
  receipts: [...ACCOUNTS_TRANSACTIONS_ACCESS, ...RECEIPTS_ACCESS],
  journal_vouchers: [...ACCOUNTS_TRANSACTIONS_ACCESS, ...JOURNAL_VOUCHERS_ACCESS],
  transfers: [...ACCOUNTS_TRANSACTIONS_ACCESS, ...FUND_TRANSFERS_ACCESS],
  debit: ACCOUNTS_TRANSACTIONS_ACCESS,
  credit: ACCOUNTS_TRANSACTIONS_ACCESS,
};

// Web Transactions page gate (and TransactionsActionTail's): any transaction permission.
export const TRANSACTIONS_PAGE_PERMISSIONS = [
  ...ACCOUNTS_TRANSACTIONS_ACCESS,
  ...PAYMENTS_ACCESS,
  ...FUND_TRANSFERS_ACCESS,
  ...RECEIPTS_ACCESS,
  ...JOURNAL_VOUCHERS_ACCESS,
];

// Backend attachmentable_type values are singular (web attachmentableTypeFor).
export const ATTACHMENTABLE_TYPES: Partial<Record<TransactionListType, string>> = {
  payments: 'payment',
  receipts: 'receipt',
  journal_vouchers: 'journal_voucher',
  transfers: 'fund_transfer',
};

// Web CostCenterSelector without allowSameType: one cost center per type; picking a second one
// of a type already chosen is dropped.
export function onePerType<T extends { type?: string | null }>(costCenters: T[]) {
  return costCenters.filter(
    (costCenter, index, list) => list.findIndex((other) => other.type === costCenter.type) === index
  );
}

// Web date pickers of the transaction forms and their cancel dialogs: a BACKDATE permission
// reaches back to the organization's recording start date (otherwise today), a POSTDATE
// permission forward to the end of the year ten years ahead (otherwise the end of today).
export function useTransactionDateBounds(
  backdatePermissions: string[],
  postdatePermissions: string[]
) {
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const canBackdate = checkOrganizationPermission(backdatePermissions);
  const canPostdate = checkOrganizationPermission(postdatePermissions);

  const minDate = canBackdate
    ? dayjs(authOrganization?.organization.recording_start_date ?? undefined).toISOString()
    : dayjs().startOf('day').toISOString();
  const maxDate = canPostdate
    ? dayjs().add(10, 'year').endOf('year').toISOString()
    : dayjs().endOf('day').toISOString();

  return { minDate, maxDate, canBackdate, canPostdate };
}

// Web amount cells: toLocaleString('en-US', { style: 'currency', currency: code }).
export function currencyAmount(amount: number | null | undefined, code?: string | null) {
  const value = Number(amount ?? 0);
  if (!code) return value.toLocaleString('en-US');
  try {
    return value.toLocaleString('en-US', { style: 'currency', currency: code });
  } catch {
    return `${code} ${value.toLocaleString('en-US')}`;
  }
}
