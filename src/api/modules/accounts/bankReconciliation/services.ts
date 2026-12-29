import { api } from '../../../client';
import { appendFile, type PickedFile } from '../../../upload';
import type { PageResult } from '../../masters/types';

// Port of live-repo accounts/bankReconciliation/bank-reconciliation-services.js. The BFF routes
// live in src/app/api/accounts/bankReconciliation/** and forward to the backend paths below.
// Web's getBanks/addBank (GET/POST /masters/banks) are banksApi in masters/banks/services.ts.

// ---- Bank accounts ------------------------------------------------------------------------

// GET /accounts/bank-accounts/eligible-ledgers: cash/bank ledgers without a bank account yet.
export type EligibleLedger = { id: number; name: string; code: string | null };

export type BankAccountBank = {
  id: number;
  name: string;
  short_name?: string | null;
  swift_code?: string | null;
};

// Zero-based column positions in a statement file (web ImportStatementDialog ColumnMap).
export type StatementColumnMap = {
  date?: number;
  description?: number;
  reference?: number;
  amount?: number;
  debit?: number;
  credit?: number;
  balance?: number;
};

// A row of GET /accounts/bank-accounts.
export type BankAccount = {
  id: number;
  ledger_id?: number;
  ledger: {
    id: number;
    name: string;
    code: string | null;
    currency?: { code: string } | null;
  };
  bank_id?: number | null;
  bank?: BankAccountBank | null;
  account_number?: string | null;
  iban?: string | null;
  swift_code?: string | null;
  auto_match_day_tolerance?: number | null;
  last_reconciled_date?: string | null;
  // The column map of the last import, offered again by the next import.
  column_map?: StatementColumnMap | null;
};

// Web BankAccountForm values, sent as they are.
export type BankAccountPayload = {
  id?: number;
  ledger_id: number | null;
  bank_id?: number | null;
  account_number?: string;
  iban?: string;
  swift_code?: string;
  auto_match_day_tolerance?: number;
};

// ---- Reconciliation workspace -------------------------------------------------------------

export type StatementLine = {
  id: number;
  line_date: string;
  description: string;
  reference?: string | null;
  amount: number;
};

// A journal on the bank ledger (a "book entry"). comparable_amount is its absolute amount
// against the bank ledger.
export type BookEntry = {
  id: number;
  journal_date: string;
  description: string;
  amount?: number;
  comparable_amount: number;
  voucher_no?: string | null;
  is_scheduled?: boolean;
  counterparty?: string | null;
  credit_ledger?: { name: string };
  debit_ledger?: { name: string };
  credit_ledger_id?: number;
  debit_ledger_id?: number;
  // The transaction behind the journal, e.g. App\Models\Accounts\Transactions\Payment.
  journalable_type?: string | null;
  journalable_id?: number | null;
};

export type LineMatch = { id: number; matched_amount: number; journal: BookEntry };

export type UnmatchedLineItem = {
  line: StatementLine;
  suggestions: BookEntry[];
  existing_matches: LineMatch[];
  remaining_amount: number;
};

export type UnmatchedBookEntry = BookEntry & {
  existing_matches: { id: number; matched_amount: number; statement_line: StatementLine }[];
  remaining_amount: number;
};

export type ReconciliationMatch = {
  id: number;
  match_type: 'auto' | 'manual';
  matched_amount: number;
  // The transaction was posted from the workspace for this match (Undo deletes it).
  created_transaction?: boolean;
  journal: BookEntry;
};

export type MatchedLine = {
  line: StatementLine;
  matches: ReconciliationMatch[];
  total_matched: number;
};

export type OutstandingBookEntry = BookEntry & {
  outstanding_item_id: number;
  marked_by?: string | null;
  marked_at?: string | null;
  outstanding_note?: string | null;
};

export type BankStatement = {
  id: number;
  statement_date_from: string;
  statement_date_to: string;
  status: string;
  opening_balance?: number;
  closing_balance: number;
  unmatched_lines_count?: number;
};

// GET /accounts/bank-accounts/{id}/reconciliation.
export type ReconciliationWorkspace = {
  bank_account?: BankAccount;
  statement: BankStatement;
  book_balance: number;
  difference: number;
  // The backend's AMOUNT_TOLERANCE.
  amount_tolerance?: number | null;
  suggestion_day_tolerance?: number;
  matched_lines: MatchedLine[];
  unmatched_lines: UnmatchedLineItem[];
  ignored_lines: StatementLine[];
  unmatched_journals: UnmatchedBookEntry[];
  outstanding_journals: OutstandingBookEntry[];
};

// GET /accounts/bank-accounts/{id}/statements.
export type BankStatementsList = { statements?: BankStatement[] };

// What the backend answers to the workspace actions.
export type ReconciliationMessage = { message?: string };

export type PostTransactionType = 'payment' | 'receipt' | 'fund_transfer' | 'journal_voucher';

// Web PostTransactionDialog body.
export type PostTransactionPayload = {
  type: PostTransactionType | null;
  other_ledger_id?: number;
  narration: string;
  reference?: string;
  cost_center_ids: (number | string)[];
};

// ---- Statement import ---------------------------------------------------------------------

export type StatementPreview = { header?: string[] };

export type StatementImportResult = {
  message?: string;
  errors?: { row: number | string; error: string }[];
};

export type StatementImportPayload = {
  statement_file: PickedFile;
  has_header_row: boolean;
  // YYYY-MM-DD
  statement_date_from: string;
  statement_date_to: string;
  // Web sanitizedNumber() strings.
  opening_balance: string;
  closing_balance: string;
  column_map: StatementColumnMap;
};

// ---- Reconciliation statement report ------------------------------------------------------

export type StatementFlag = 'reconciled' | 'unreconciled' | 'partial' | 'outstanding' | 'ignored';
export type StatementView = 'both' | 'reconciled' | 'unreconciled';

export type StatementLineMatch = {
  voucher_no?: string | null;
  counterparty?: string | null;
  description?: string | null;
  matched_amount: number;
  // Days the book entry is dated before (positive) or after (negative) the line.
  days_gap?: number | null;
  matched_by?: string | null;
  matched_at?: string | null;
};

export type StatementEntryMatch = {
  line_date: string;
  matched_amount: number;
  matched_by?: string | null;
};

export type ReconciliationStatementStatement = {
  id: number;
  statement_date_from: string;
  statement_date_to: string;
  status: string;
  completed_by?: string | null;
  completed_at?: string | null;
  opening_balance: number;
  closing_balance: number;
  book_opening: number;
  book_closing: number;
};

type BalancePair = { bank?: number | null; books?: number | null; difference?: number | null };
type FlagTotals = Record<StatementFlag, { count: number; amount: number }>;

// GET /accounts/bank-accounts/{id}/reconciliation-statement.
export type ReconciliationStatementData = {
  bank_account?: { name?: string | null; bank?: string | null };
  from: string;
  to: string;
  view: StatementView;
  statements: ReconciliationStatementStatement[];
  balances: { opening?: BalancePair | null; closing?: BalancePair | null };
  totals: { lines: FlagTotals; entries: FlagTotals };
  lines: {
    id: number;
    line_date: string;
    description: string;
    amount: number;
    flag: StatementFlag;
    matches: StatementLineMatch[];
  }[];
  entries: {
    id: number;
    journal_date: string;
    voucher_no?: string | null;
    description?: string | null;
    counterparty?: string | null;
    amount: number;
    flag: StatementFlag;
    remaining_amount: number;
    lines: StatementEntryMatch[];
  }[];
};

export const bankReconciliationApi = {
  // Web: getBankAccounts → /api/accounts/bankReconciliation/bankAccounts → GET /accounts/bank-accounts.
  async bankAccounts(params: { page?: number; limit?: number; keyword?: string }) {
    const { page = 1, limit = 10, ...queryParams } = params;
    const { data } = await api.get<PageResult<BankAccount>>('/accounts/bank-accounts', {
      params: { page, limit, ...queryParams },
    });
    return data;
  },
  // Web: getEligibleLedgers → /api/accounts/bankReconciliation/bankAccounts/eligibleLedgers → GET /accounts/bank-accounts/eligible-ledgers.
  async eligibleLedgers() {
    const { data } = await api.get<EligibleLedger[]>('/accounts/bank-accounts/eligible-ledgers');
    return data;
  },
  // Web: addBankAccount → /api/accounts/bankReconciliation/bankAccounts → POST /accounts/bank-accounts.
  async addBankAccount(payload: BankAccountPayload) {
    const { data } = await api.post<ReconciliationMessage>('/accounts/bank-accounts', payload);
    return data;
  },
  // Web: updateBankAccount → /api/accounts/bankReconciliation/bankAccounts/{id} → PUT /accounts/bank-accounts/{id}.
  async updateBankAccount(payload: BankAccountPayload & { id: number }) {
    const { data } = await api.put<ReconciliationMessage>(
      `/accounts/bank-accounts/${payload.id}`,
      payload
    );
    return data;
  },
  // Web: deleteBankAccount → /api/accounts/bankReconciliation/bankAccounts/{id} → DELETE /accounts/bank-accounts/{id}.
  async deleteBankAccount(bankAccountId: number) {
    const { data } = await api.delete<ReconciliationMessage>(
      `/accounts/bank-accounts/${bankAccountId}`
    );
    return data;
  },

  // Web: previewColumns → /api/accounts/bankReconciliation/bankAccounts/previewColumns → POST /accounts/bank-accounts/preview-columns (multipart).
  async previewColumns(statementFile: PickedFile) {
    const form = new FormData();
    appendFile(form, 'statement_file', statementFile);
    const { data } = await api.post<StatementPreview>(
      '/accounts/bank-accounts/preview-columns',
      form
    );
    return data;
  },
  // Web: importStatement → /api/accounts/bankReconciliation/bankAccounts/{id}/importStatement → POST /accounts/bank-accounts/{id}/import-statement (multipart).
  async importStatement(bankAccountId: number, payload: StatementImportPayload) {
    const form = new FormData();
    appendFile(form, 'statement_file', payload.statement_file);
    form.append('has_header_row', payload.has_header_row ? '1' : '0');
    form.append('statement_date_from', payload.statement_date_from);
    form.append('statement_date_to', payload.statement_date_to);
    form.append('opening_balance', payload.opening_balance);
    form.append('closing_balance', payload.closing_balance);
    // Web sends only the mapped columns, as column_map[field].
    Object.entries(payload.column_map).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value) !== '') {
        form.append(`column_map[${key}]`, String(value));
      }
    });
    const { data } = await api.post<StatementImportResult>(
      `/accounts/bank-accounts/${bankAccountId}/import-statement`,
      form
    );
    return data;
  },

  // Web: getReconciliationWorkspace → /api/accounts/bankReconciliation/bankAccounts/{id}/reconciliation → GET /accounts/bank-accounts/{id}/reconciliation.
  async reconciliationWorkspace(bankAccountId: number, params: { statement_id?: number } = {}) {
    const { data } = await api.get<ReconciliationWorkspace>(
      `/accounts/bank-accounts/${bankAccountId}/reconciliation`,
      { params }
    );
    return data;
  },
  // Web: getReconciliationStatement → /api/accounts/bankReconciliation/bankAccounts/{id}/reconciliationStatement → GET /accounts/bank-accounts/{id}/reconciliation-statement.
  async reconciliationStatement(
    bankAccountId: number,
    params: { from: string; to: string; view: StatementView }
  ) {
    const { data } = await api.get<ReconciliationStatementData>(
      `/accounts/bank-accounts/${bankAccountId}/reconciliation-statement`,
      { params }
    );
    return data;
  },
  // Web: listStatements → /api/accounts/bankReconciliation/bankAccounts/{id}/statements → GET /accounts/bank-accounts/{id}/statements.
  async listStatements(bankAccountId: number) {
    const { data } = await api.get<BankStatementsList>(
      `/accounts/bank-accounts/${bankAccountId}/statements`
    );
    return data;
  },

  // Web: matchLine → /api/accounts/bankReconciliation/statementLines/{id}/match → POST /accounts/bank-statement-lines/{id}/match.
  async matchLine(lineId: number, journalIds: number[]) {
    const { data } = await api.post<ReconciliationMessage>(
      `/accounts/bank-statement-lines/${lineId}/match`,
      { journal_ids: journalIds }
    );
    return data;
  },
  // Web: unmatchLine → /api/accounts/bankReconciliation/statementLines/{id}/unmatch → POST /accounts/bank-statement-lines/{id}/unmatch.
  async unmatchLine(lineId: number) {
    const { data } = await api.post<ReconciliationMessage>(
      `/accounts/bank-statement-lines/${lineId}/unmatch`
    );
    return data;
  },
  // Web: removeMatch → /api/accounts/bankReconciliation/matches/{id}/remove → POST /accounts/bank-reconciliation-matches/{id}/remove.
  async removeMatch(matchId: number) {
    const { data } = await api.post<ReconciliationMessage>(
      `/accounts/bank-reconciliation-matches/${matchId}/remove`
    );
    return data;
  },
  // Web: matchJournal → /api/accounts/bankReconciliation/bankAccounts/{id}/journals/{journalId}/matchLines → POST /accounts/bank-accounts/{id}/journals/{journalId}/match-lines.
  async matchJournal(bankAccountId: number, journalId: number, lineIds: number[]) {
    const { data } = await api.post<ReconciliationMessage>(
      `/accounts/bank-accounts/${bankAccountId}/journals/${journalId}/match-lines`,
      { line_ids: lineIds }
    );
    return data;
  },
  // Web: markOutstanding → /api/accounts/bankReconciliation/bankAccounts/{id}/journals/{journalId}/markOutstanding → POST /accounts/bank-accounts/{id}/journals/{journalId}/mark-outstanding.
  async markOutstanding(bankAccountId: number, journalId: number, note?: string) {
    const { data } = await api.post<ReconciliationMessage>(
      `/accounts/bank-accounts/${bankAccountId}/journals/${journalId}/mark-outstanding`,
      { note }
    );
    return data;
  },
  // Web: unmarkOutstanding → /api/accounts/bankReconciliation/outstandingItems/{id}/unmark → POST /accounts/bank-reconciliation-outstanding-items/{id}/unmark.
  async unmarkOutstanding(itemId: number) {
    const { data } = await api.post<ReconciliationMessage>(
      `/accounts/bank-reconciliation-outstanding-items/${itemId}/unmark`
    );
    return data;
  },
  // Web: ignoreLine → /api/accounts/bankReconciliation/statementLines/{id}/ignore → POST /accounts/bank-statement-lines/{id}/ignore.
  async ignoreLine(lineId: number) {
    const { data } = await api.post<ReconciliationMessage>(
      `/accounts/bank-statement-lines/${lineId}/ignore`
    );
    return data;
  },
  // Web: unignoreLine → /api/accounts/bankReconciliation/statementLines/{id}/unignore → POST /accounts/bank-statement-lines/{id}/unignore.
  async unignoreLine(lineId: number) {
    const { data } = await api.post<ReconciliationMessage>(
      `/accounts/bank-statement-lines/${lineId}/unignore`
    );
    return data;
  },
  // Web: markOutstandingBulk → /api/accounts/bankReconciliation/bankAccounts/{id}/markOutstandingBulk → POST /accounts/bank-accounts/{id}/mark-outstanding-bulk.
  async markOutstandingBulk(bankAccountId: number, journalIds: number[], note?: string) {
    const { data } = await api.post<ReconciliationMessage>(
      `/accounts/bank-accounts/${bankAccountId}/mark-outstanding-bulk`,
      { journal_ids: journalIds, note }
    );
    return data;
  },
  // Web: unmarkOutstandingBulk → /api/accounts/bankReconciliation/bankAccounts/{id}/unmarkOutstandingBulk → POST /accounts/bank-accounts/{id}/unmark-outstanding-bulk.
  async unmarkOutstandingBulk(bankAccountId: number, itemIds: number[]) {
    const { data } = await api.post<ReconciliationMessage>(
      `/accounts/bank-accounts/${bankAccountId}/unmark-outstanding-bulk`,
      { item_ids: itemIds }
    );
    return data;
  },
  // Web: ignoreLinesBulk → /api/accounts/bankReconciliation/statements/{id}/lines/ignoreBulk → POST /accounts/bank-statements/{id}/lines/ignore-bulk.
  async ignoreLinesBulk(statementId: number, lineIds: number[]) {
    const { data } = await api.post<ReconciliationMessage>(
      `/accounts/bank-statements/${statementId}/lines/ignore-bulk`,
      { line_ids: lineIds }
    );
    return data;
  },
  // Web: unignoreLinesBulk → /api/accounts/bankReconciliation/statements/{id}/lines/unignoreBulk → POST /accounts/bank-statements/{id}/lines/unignore-bulk.
  async unignoreLinesBulk(statementId: number, lineIds: number[]) {
    const { data } = await api.post<ReconciliationMessage>(
      `/accounts/bank-statements/${statementId}/lines/unignore-bulk`,
      { line_ids: lineIds }
    );
    return data;
  },
  // Web: postTransaction → /api/accounts/bankReconciliation/statementLines/{id}/postTransaction → POST /accounts/bank-statement-lines/{id}/post-transaction.
  async postTransaction(lineId: number, payload: PostTransactionPayload) {
    const { data } = await api.post<ReconciliationMessage>(
      `/accounts/bank-statement-lines/${lineId}/post-transaction`,
      payload
    );
    return data;
  },
  // Web: undoPostedTransaction → /api/accounts/bankReconciliation/matches/{id}/undo → POST /accounts/bank-reconciliation-matches/{id}/undo.
  async undoPostedTransaction(matchId: number) {
    const { data } = await api.post<ReconciliationMessage>(
      `/accounts/bank-reconciliation-matches/${matchId}/undo`
    );
    return data;
  },
  // Web: completeStatement → /api/accounts/bankReconciliation/statements/{id}/complete → POST /accounts/bank-statements/{id}/complete.
  async completeStatement(statementId: number) {
    const { data } = await api.post<ReconciliationMessage>(
      `/accounts/bank-statements/${statementId}/complete`
    );
    return data;
  },
  // Web: reopenStatement → /api/accounts/bankReconciliation/statements/{id}/reopen → POST /accounts/bank-statements/{id}/reopen.
  async reopenStatement(statementId: number) {
    const { data } = await api.post<ReconciliationMessage>(
      `/accounts/bank-statements/${statementId}/reopen`
    );
    return data;
  },
  // Web: deleteStatement → /api/accounts/bankReconciliation/statements/{id} → DELETE /accounts/bank-statements/{id}.
  async deleteStatement(statementId: number) {
    const { data } = await api.delete<ReconciliationMessage>(
      `/accounts/bank-statements/${statementId}`
    );
    return data;
  },
};
