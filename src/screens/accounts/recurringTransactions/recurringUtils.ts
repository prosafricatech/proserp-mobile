import dayjs from 'dayjs';

// Port of live-repo accounts/recurringTransactions/recurring-utils.ts: the schedule form, the
// payload helpers the four transaction forms use, and the line editor helpers.

export type ScheduleTransactionType = 'journal_voucher' | 'payment' | 'receipt' | 'fund_transfer';

export type ScheduleForm = {
  name: string;
  amount_mode: 'fixed' | 'total';
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  repeat_every: number;
  weekdays: number[];
  month_end: boolean;
  start_date: string;
  post_time: string;
  end_mode: 'never' | 'date' | 'count';
  end_date: string;
  max_occurrences: number | '';
};

// The schedule fields as the show endpoint returns them (the parts the edit form reads).
export type StoredSchedule = {
  name: string;
  amount_mode: ScheduleForm['amount_mode'];
  frequency: ScheduleForm['frequency'];
  repeat_every: number;
  weekdays?: number[] | null;
  month_end?: boolean | number | null;
  start_date: string;
  post_time?: string | null;
  end_date?: string | null;
  max_occurrences?: number | null;
};

export type ScheduleStatus = 'active' | 'paused' | 'completed';

// One row of GET /accounts/recurring_transactions (the fields the list reads).
export type RecurringScheduleRow = {
  id: number;
  name: string;
  transaction_type: ScheduleTransactionType;
  amount_mode: ScheduleForm['amount_mode'];
  frequency: ScheduleForm['frequency'];
  repeat_every: number;
  amount?: number | string | null;
  next_run_date?: string | null;
  occurrences_count: number;
  max_occurrences?: number | null;
  status: ScheduleStatus;
  // A schedule that failed to post keeps its error on the row.
  last_error?: string | null;
};

// One posting of a schedule (GET /accounts/recurring_transactions/{id} → runs).
export type RecurringRun = {
  id: number;
  occurrence_no: number;
  scheduled_date: string;
  voucherNo?: string | null;
  status: 'posted' | 'failed' | string;
  error?: string | null;
  cancelled_at?: string | null;
};

// GET /accounts/recurring_transactions/{id}: the schedule, its stored payload and its postings.
export type RecurringScheduleDetails = RecurringScheduleRow &
  StoredSchedule & {
    timezone?: string | null;
    payload: StoredSchedulePayload & {
      currency_id?: number | null;
      exchange_rate?: number | string | null;
      cost_center_ids?: number[] | null;
    };
    runs?: RecurringRun[] | null;
  };

// Order shown in the picker (Monday first); values are the backend's
// 0 = Sunday .. 6 = Saturday.
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const emptyScheduleForm = (name: string, startDate?: string): ScheduleForm => ({
  name,
  amount_mode: 'fixed',
  frequency: 'monthly',
  repeat_every: 1,
  weekdays: [],
  month_end: false,
  start_date: startDate ?? dayjs().format('YYYY-MM-DD'),
  post_time: '00:00',
  end_mode: 'count',
  end_date: '',
  max_occurrences: 12,
});

// A copy of an existing transaction is the first period already, so the
// schedule starts a month on from it, but never in the past.
export const defaultStartDate = (transactionDate?: string) => {
  const oneMonthOn = dayjs(transactionDate).add(1, 'month');
  return (oneMonthOn.isValid() && oneMonthOn.isAfter(dayjs(), 'day') ? oneMonthOn : dayjs()).format(
    'YYYY-MM-DD'
  );
};

export const scheduleFormFromSchedule = (schedule: StoredSchedule): ScheduleForm => ({
  name: schedule.name,
  amount_mode: schedule.amount_mode,
  frequency: schedule.frequency,
  repeat_every: schedule.repeat_every,
  weekdays: schedule.weekdays ?? [],
  month_end: !!schedule.month_end,
  start_date: dayjs(schedule.start_date).format('YYYY-MM-DD'),
  post_time: (schedule.post_time ?? '00:00').slice(0, 5),
  end_mode: schedule.end_date ? 'date' : schedule.max_occurrences ? 'count' : 'never',
  end_date: schedule.end_date ? dayjs(schedule.end_date).format('YYYY-MM-DD') : '',
  max_occurrences: schedule.max_occurrences ?? '',
});

export const toSchedulePayload = (form: ScheduleForm) => {
  // A total spread over periods ends by itself after that many periods.
  const endMode = form.amount_mode === 'total' ? 'count' : form.end_mode;

  return {
    name: form.name.trim(),
    amount_mode: form.amount_mode,
    frequency: form.frequency,
    repeat_every: Number(form.repeat_every),
    weekdays: form.frequency === 'weekly' && form.weekdays.length ? form.weekdays : undefined,
    month_end: form.frequency === 'monthly' ? form.month_end : false,
    start_date: form.start_date,
    post_time: form.post_time || '00:00',
    end_date: endMode === 'date' && form.end_date ? form.end_date : null,
    max_occurrences:
      endMode === 'count' && form.max_occurrences ? Number(form.max_occurrences) : null,
  };
};

export const isScheduleFormComplete = (form: ScheduleForm) => {
  const endMode = form.amount_mode === 'total' ? 'count' : form.end_mode;

  return (
    form.name.trim() !== '' &&
    !!form.start_date &&
    Number(form.repeat_every) >= 1 &&
    (endMode !== 'count' || Number(form.max_occurrences) >= 1) &&
    (endMode !== 'date' || !!form.end_date)
  );
};

// The transaction fields canRepeatTransaction reads.
export type RepeatableTransaction = {
  cancelled_at?: string | null;
  system_source?: string | null;
  is_system_generated?: boolean | null;
  requisition_approval_id?: number | null;
  editable?: boolean | null;
};

// Whether the "Repeat" action applies. The server is the real gate; this just
// keeps the menu from offering something it will refuse: cancelled
// transactions, ones another module or schedule generated (the backend sets
// system_source / editable=false for them) and payments raised from a
// requisition.
export const canRepeatTransaction = (transaction: RepeatableTransaction) =>
  !transaction.cancelled_at &&
  !transaction.system_source &&
  !transaction.is_system_generated &&
  !transaction.requisition_approval_id &&
  transaction.editable !== false;

// The transaction form values buildScheduleBody reads.
export type ScheduleSourceValues = {
  narration?: string;
  currency_id?: number | null;
  exchange_rate?: number | string | null;
  cost_centers?: { id: number }[] | null;
  debit_ledger_id?: number | null;
  credit_ledger_id?: number | null;
  items?:
    | {
        debit_ledger_id?: number | null;
        credit_ledger_id?: number | null;
        amount: number | string;
        description?: string;
      }[]
    | null;
};

// Turns a transaction form's values plus the schedule fields into the body
// the create endpoint expects. The forms keep the bank/source side at the top
// level (credit for payments and transfers, debit for receipts); the server
// wants it as header_ledger_id and each line as both ledgers, so only the
// line fields it reads are sent.
export const buildScheduleBody = (
  type: ScheduleTransactionType,
  values: ScheduleSourceValues,
  schedule: ScheduleForm
) => ({
  ...toSchedulePayload(schedule),
  transaction_type: type,
  narration: values.narration,
  currency_id: values.currency_id,
  exchange_rate: values.exchange_rate,
  cost_centers: (values.cost_centers ?? []).map((costCenter) => ({ id: costCenter.id })),
  header_ledger_id:
    type === 'receipt'
      ? values.debit_ledger_id
      : type === 'journal_voucher'
        ? undefined
        : values.credit_ledger_id,
  items: (values.items ?? []).map((item) => ({
    debit_ledger_id: item.debit_ledger_id,
    credit_ledger_id: item.credit_ledger_id,
    amount: item.amount,
    description: item.description,
  })),
});

// ---- The lines of a schedule (what each posting contains) -----------------

export type LedgerStub = { id: number; name: string } | null;

export type ScheduleLine = {
  // Stable across adds and removes, so each line keeps its own ledger pickers.
  key: string;
  debit: LedgerStub;
  credit: LedgerStub;
  amount: string;
  description: string;
};

export type ScheduleLines = {
  narration: string;
  // The bank/source side kept at the top: credit of a payment or transfer,
  // debit of a receipt. A journal voucher has none.
  header: LedgerStub;
  lines: ScheduleLine[];
};

// A schedule's stored payload as the show endpoint returns it, with the ledger names resolved.
export type StoredSchedulePayload = {
  narration?: string | null;
  header_ledger_id?: number | null;
  header_ledger_name?: string | null;
  items?:
    | {
        debit_ledger_id?: number | null;
        debit_ledger_name?: string | null;
        credit_ledger_id?: number | null;
        credit_ledger_name?: string | null;
        amount?: number | string | null;
        description?: string | null;
      }[]
    | null;
};

let lineCounter = 0;
export const newLineKey = () => `line-${++lineCounter}`;

export const emptyScheduleLine = (): ScheduleLine => ({
  key: newLineKey(),
  debit: null,
  credit: null,
  amount: '',
  description: '',
});

export const hasHeaderLedger = (type: ScheduleTransactionType) => type !== 'journal_voucher';

// Which side of a line the user picks: the header takes the other side.
export const pickedSides = (
  type: ScheduleTransactionType
): { debit: boolean; credit: boolean } => ({
  debit: type !== 'receipt',
  credit: type === 'journal_voucher' || type === 'receipt',
});

const ledgerStub = (id?: number | null, name?: string | null): LedgerStub =>
  id ? { id, name: name ?? `#${id}` } : null;

export const scheduleLinesFromPayload = (payload: StoredSchedulePayload): ScheduleLines => ({
  narration: payload.narration ?? '',
  header: ledgerStub(payload.header_ledger_id, payload.header_ledger_name),
  lines: (payload.items ?? []).map((item) => ({
    key: newLineKey(),
    debit: ledgerStub(item.debit_ledger_id, item.debit_ledger_name),
    credit: ledgerStub(item.credit_ledger_id, item.credit_ledger_name),
    amount: String(item.amount ?? ''),
    description: item.description ?? '',
  })),
});

export const lineErrors = (
  type: ScheduleTransactionType,
  state: ScheduleLines,
  line: ScheduleLine
) => {
  const sides = pickedSides(type);
  const headerId = state.header?.id;

  return {
    debit: sides.debit && !line.debit ? 'required' : null,
    credit: sides.credit && !line.credit ? 'required' : null,
    amount: !(Number(line.amount) > 0) ? 'amount' : null,
    description: !line.description.trim() ? 'required' : null,
    same:
      (type === 'journal_voucher' && !!line.debit && line.debit.id === line.credit?.id) ||
      ((type === 'payment' || type === 'fund_transfer') &&
        !!line.debit &&
        line.debit.id === headerId) ||
      (type === 'receipt' && !!line.credit && line.credit.id === headerId),
  };
};

export const scheduleLinesAreValid = (type: ScheduleTransactionType, state: ScheduleLines) =>
  state.narration.trim() !== '' &&
  state.narration.length <= 500 &&
  (!hasHeaderLedger(type) || !!state.header) &&
  state.lines.length > 0 &&
  state.lines.every((line) => {
    const errors = lineErrors(type, state, line);
    return !errors.debit && !errors.credit && !errors.amount && !errors.description && !errors.same;
  });

// The part of the update body that the lines decide. The server derives the
// ledger a type keeps at the top from header_ledger_id, so only the side the
// user picks is sent on each line.
export const scheduleLinesToBody = (type: ScheduleTransactionType, state: ScheduleLines) => ({
  narration: state.narration.trim(),
  header_ledger_id: hasHeaderLedger(type) ? state.header?.id : undefined,
  items: state.lines.map((line) => ({
    debit_ledger_id: line.debit?.id,
    credit_ledger_id: line.credit?.id,
    amount: Number(line.amount),
    description: line.description.trim(),
  })),
});
