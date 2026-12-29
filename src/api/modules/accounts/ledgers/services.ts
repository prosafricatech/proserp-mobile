import { api } from '../../../client';

export type LedgerBalance = { amount: number; side: string };

export type LedgerOption = {
  id: number;
  name: string;
  code?: string | null;
  alias?: string | null;
  ledger_group_id?: number;
  nature_id?: number;
  currency_id?: number | null;
  currency?: { id: number; name: string; code: string; symbol?: string } | null;
  stakeholders?: { id: number; name: string }[];
};

// GET /accounts/ledgerOptions returns the chart of accounts as a tree of groups.
export type LedgerGroupOption = {
  nature_id: number;
  original_name: string;
  ledgers?: LedgerOption[];
  children_with_ledgers?: LedgerGroupOption[];
};

// One row of GET /my-ledgers: a ledger linked to the signed-in user (e.g. their imprest).
export type MyLedger = {
  id: number;
  type?: string;
  ledger_id?: number;
  name?: string;
  ledger?: { id?: number; name?: string; balance?: LedgerBalance };
};

// One node of GET /accounts/ledger_group: the chart of accounts groups as a tree.
export type LedgerGroup = {
  id: number;
  name: string;
  code?: string | null;
  alias?: string | null;
  description?: string | null;
  is_editable?: number;
  ledger_group_id?: number | null;
  nature_id: number;
  original_name?: string;
  children?: LedgerGroup[];
};

// The ledger POST /accounts/ledger returns (web QuickAddLedger MiniLedger).
export type CreatedLedger = {
  id: number;
  name: string;
  code?: string | null;
  alias?: string | null;
  ledger_group_id?: number;
  nature_id?: number;
};

export type LedgerPayload = {
  name: string;
  alias?: string;
  code?: string;
  description?: string;
  ledger_group_id: number;
  opening_balance?: number;
  opening_balance_side: 'credit' | 'debit';
  as_at: string;
  cost_center_id?: number | null;
};

// Web AddQuickLedgerGroup sends the parent as the string parentGroupId.
export type LedgerGroupPayload = {
  name: string;
  alias?: string;
  parentGroupId: string;
  description?: string;
};

// Web CreateLedgerGroup's form values: the create and edit bodies (edit adds the group id).
export type LedgerGroupSavePayload = LedgerGroupPayload & {
  id: number | null;
  code: string | null;
};

// Web LedgerForm's form values: the body of both create and update (update adds the id).
export type LedgerSavePayload = {
  id?: number;
  name: string;
  alias?: string | null;
  code?: string | null;
  description?: string | null;
  ledger_group_id: number | null;
  opening_balance?: number;
  opening_balance_side?: 'credit' | 'debit';
  as_at?: string | null;
  cost_center_id?: number | null;
  currency_id: number | null;
};

// One row of GET /accounts/ledger (the Ledgers list; web LedgerListItem's Ledger). Web passes the
// whole row to LedgerForm, the statement and the fund transfer form.
export type LedgerListRow = {
  id: number;
  name: string;
  alias: string | null;
  code?: string | null;
  description?: string | null;
  ledger_group_id?: number;
  ledger_group: {
    id: number;
    name: string;
    nature_id: number;
    nature: { name: string };
  };
  currency_id?: number | null;
  currency?: LedgerStatementCurrency | null;
  balance?: LedgerBalance;
  foreign_balance?: LedgerBalance | null;
  is_cash_or_bank?: boolean;
  // Web locks the currency of a ledger that already has transactions.
  has_transactions?: boolean;
  // Web reads ledger.increasesWith for the statement's running balance when the row has it.
  increasesWith?: 'DR' | 'CR';
};

export type LedgerListPage = {
  data: LedgerListRow[];
  current_page: number;
  last_page: number;
  total: number;
};

// GET /accounts/ledgers/{id}/opening_balance_journal: the journal that posted the opening balance
// (empty when the ledger has none).
export type OpeningBalanceJournal = {
  amount: number | string;
  credit_ledger_id: number;
  debit_ledger_id?: number;
  cost_centers: { id: number; name: string; type?: string | null }[];
};

// Web LedgersMergeForm body; the flag is added after the backend asks to reassign stakeholders.
export type LedgerMergePayload = {
  remaining_ledger_id: number;
  dissolved_ledgers_ids: number[];
  confirm_stakeholder_reassignment?: boolean;
};

type IndexedLedger = { ledger: LedgerOption; groupPath: string[] };

function indexLedgers(groups: LedgerGroupOption[]) {
  const result: IndexedLedger[] = [];
  const path: string[] = [];
  const walk = (current: LedgerGroupOption[], parentNatureId: number | null) => {
    for (const group of current) {
      const natureId = parentNatureId ?? group.nature_id;
      path.push(group.original_name);
      for (const ledger of group.ledgers ?? []) {
        result.push({ ledger: { ...ledger, nature_id: natureId }, groupPath: path.slice() });
      }
      if (group.children_with_ledgers?.length) walk(group.children_with_ledgers, natureId);
      path.pop();
    }
  };
  walk(groups, null);
  return result;
}

// Same rule as live-repo LedgerSelectProvider isLedgerPathAccessible(): a ledger is
// selectable when some group on its path is allowed and none below that is blocked.
function isPathAccessible(groupPath: string[], notAllowed: Set<string>, allowed: Set<string>) {
  let inheritedAllowed = false;
  for (let i = 0; i < groupPath.length; i++) {
    const name = groupPath[i];
    const accessible: boolean =
      !notAllowed.has(name) && (allowed.size === 0 || allowed.has(name) || inheritedAllowed);
    if (i === groupPath.length - 1) return accessible;
    inheritedAllowed = accessible || inheritedAllowed;
  }
  return false;
}

// Port of LedgerSelectProvider.extractLedgers(notAllowedGroups, allowedGroups, …).
export function extractLedgers(
  groups: LedgerGroupOption[] | undefined,
  {
    allowedGroups = [],
    notAllowedGroups = [],
    allowedLedgerIds = [],
    notAllowedLedgerIds = [],
  }: {
    allowedGroups?: string[];
    notAllowedGroups?: string[];
    // An empty list allows every ledger, like web's empty allowedLedgers set.
    allowedLedgerIds?: number[];
    notAllowedLedgerIds?: number[];
  }
) {
  const allowed = new Set(allowedGroups);
  const notAllowed = new Set(notAllowedGroups);
  const allowedIds = new Set(allowedLedgerIds);
  const blockedIds = new Set(notAllowedLedgerIds);
  return indexLedgers(groups ?? [])
    .filter(
      ({ ledger, groupPath }) =>
        !blockedIds.has(ledger.id) &&
        (allowedIds.size === 0 || allowedIds.has(ledger.id)) &&
        isPathAccessible(groupPath, notAllowed, allowed)
    )
    .map(({ ledger }) => ledger);
}

export const ledgersApi = {
  // Web: ledgerServices.getLedgerOptions → /api/accountsAndFinance/ledgers/getLedgerOptions → GET /accounts/ledgerOptions.
  async options(type = 'all') {
    const { data } = await api.get<LedgerGroupOption[]>('/accounts/ledgerOptions', {
      params: { type },
    });
    return data;
  },
  // Web: userLedgerServices.getMyLedgers → /api/accountsAndFinance/my-ledgers → GET /my-ledgers.
  async myLedgers() {
    const { data } = await api.get<MyLedger[] | { data: MyLedger[] }>('/my-ledgers');
    return Array.isArray(data) ? data : (data?.data ?? []);
  },
  // The BFF forwards only keyword, page and limit.
  // Web: ledgerServices.getLedgers → /api/accountsAndFinance/ledgers → GET /accounts/ledger.
  async list({ keyword, page, limit }: { keyword: string; page: number; limit: number }) {
    const { data } = await api.get<LedgerListPage>('/accounts/ledger', {
      params: { keyword, page, limit },
    });
    return data;
  },
  // Web: ledgerServices.add → /api/accountsAndFinance/ledgers/add → POST /accounts/ledger.
  async add(payload: LedgerPayload | LedgerSavePayload) {
    const { data } = await api.post<{ message?: string; ledger: CreatedLedger }>(
      '/accounts/ledger',
      payload
    );
    return data;
  },
  // Web: ledgerServices.update → /api/accountsAndFinance/ledgers/{id}/update → PUT /accounts/ledger/{id}.
  async update(payload: LedgerSavePayload & { id: number }) {
    const { data } = await api.put<{ message?: string }>(`/accounts/ledger/${payload.id}`, payload);
    return data;
  },
  // Web: ledgerServices.delete → /api/accountsAndFinance/ledgers/{id}/delete → DELETE /accounts/ledger/{id}.
  async remove(id: number) {
    const { data } = await api.delete<{ message?: string }>(`/accounts/ledger/${id}`);
    return data;
  },
  // Web LedgerForm calls it directly with axios.
  // Web: LedgerForm (axios.get) → /api/accountsAndFinance/ledgers/{id}/opening_balance_journal → GET /accounts/ledgers/{id}/opening_balance_journal.
  async openingBalanceJournal(id: number) {
    const { data } = await api.get<OpeningBalanceJournal | null | ''>(
      `/accounts/ledgers/${id}/opening_balance_journal`
    );
    return data || null;
  },
  // Web: ledgerServices.mergeLedgers → /api/accountsAndFinance/ledgers/mergeLedgers → POST /accounts/merge-ledgers.
  async merge(payload: LedgerMergePayload) {
    const { data } = await api.post<{ message?: string }>('/accounts/merge-ledgers', payload);
    return data;
  },
  // Web: LedgerGroupProvider → /api/accountsAndFinance/ledgers/ledger_group → GET /accounts/ledger_group.
  async ledgerGroups() {
    const { data } = await api.get<{ ledgerGroups: LedgerGroup[] }>('/accounts/ledger_group');
    return data;
  },
  // Web: ledgerServices.storeLedgerGroup → /api/accountsAndFinance/ledgers/storeLedgerGroup → POST /accounts/ledger_group.
  async storeLedgerGroup(payload: LedgerGroupPayload | LedgerGroupSavePayload) {
    const { data } = await api.post<{ message?: string }>('/accounts/ledger_group', payload);
    return data;
  },
  // Web: ledgerServices.updateLedgerGroup → /api/accountsAndFinance/ledgers/{id}/updateLedgerGroup → PUT /accounts/ledger_group/{id}.
  async updateLedgerGroup(payload: LedgerGroupSavePayload & { id: number }) {
    const { data } = await api.put<{ message?: string }>(
      `/accounts/ledger_group/${payload.id}`,
      payload
    );
    return data;
  },
  // Web TreeItemLabel calls it directly with axios.
  // Web: TreeItemLabel (axios.delete) → /api/accountsAndFinance/ledgers/{id}/deleteLedgerGroup → DELETE /accounts/ledger_group/{id}.
  async deleteLedgerGroup(id: number) {
    const { data } = await api.delete<{ message?: string }>(`/accounts/ledger_group/${id}`);
    return data;
  },
  // The ledger statement (Ledgers list, report drill-downs, budgets, project liabilities). The
  // BFF forwards keys ending in [] with append and the rest with set.
  // Web: ledgerServices.statement → /api/accountsAndFinance/ledgers/{id}/statement → GET /accounts/ledger/{id}/statement.
  async statement(params: LedgerStatementParams) {
    const { data } = await api.get<LedgerStatementData>(
      `/accounts/ledger/${params.ledger_id}/statement`,
      { params }
    );
    return data;
  },
};

// ---- Ledger statement (port of the LedgerStatementOnScreen / LedgerStatementDialogContent types)

export type LedgerStatementParams = {
  ledger_id: number;
  from: string;
  to: string;
  cost_center_ids?: number[] | 'all';
  with_item_description?: boolean;
} & Record<string, unknown>;

export type LedgerStatementCurrency = {
  id: number;
  name: string;
  code: string;
  symbol: string;
  name_plural?: string;
  symbol_native?: string;
};

export type LedgerStatementTransaction = {
  transactionDate: string;
  voucherNo?: string;
  reference?: string;
  description: string;
  debit: number;
  credit: number;
  debit_foreign?: number;
  credit_foreign?: number;
  correspondingLedger?: string | null;
  isCancelled?: boolean;
  isReversal?: boolean;
  isScheduled?: boolean;
};

export type LedgerStatementData = {
  // The first row is the opening balance.
  transactions: LedgerStatementTransaction[];
  filters: {
    from: string;
    to: string;
    cost_centers?: { id: number; name: string }[];
    ledgerName?: string;
    ledger?: {
      id: number;
      name: string;
      code: string;
      currency?: LedgerStatementCurrency | null;
    };
  };
};
