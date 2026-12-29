// Port of the shapes live-repo sms components declare inline (SmsBalanceCard, SmsSendForm,
// SmsBulkSendForm, SmsEmployeeFilterPicker, SmsMessageListItem, SmsTransactionListItem).

// GET /sms/balance.
export type SmsBalance = {
  balance: number;
  is_active: boolean;
  low_balance_threshold: number;
  is_low_balance: boolean;
};

// One row of GET /sms/messages.
export type SmsMessage = {
  id: number;
  to: string;
  body: string;
  status: string;
  segments: number;
  cost: number;
  error?: string | null;
  created_at: string;
};

export type SmsTransactionType = 'topup' | 'deduction' | 'refund' | 'adjustment';

// One row of GET /sms/transactions.
export type SmsTransaction = {
  id: number;
  type: SmsTransactionType;
  amount: number;
  balance_after: number;
  notes?: string | null;
  created_at: string;
};

// The messages and transactions pages: web reads only `data` and `total` (JumboRqList dataKey
// 'data', countKey 'total'); the services turn them into the page ProsRqList reads.
export type SmsListResponse<T> = { data?: T[]; total?: number };
export type SmsListPage<T> = { data: T[]; current_page: number; last_page?: number };
export type SmsListParams = { page: number; limit: number };

// POST /sms/send.
export type SmsSendPayload = { recipients: string[]; body: string };
export type SmsSendResult = { to: string; status: string; id: number };
export type SmsSendResponse = { message: string; results: SmsSendResult[] };

// POST /sms/bulk-send. A raw recipient line is "phone" or "phone,name".
export type SmsBulkRecipient = { to: string; params?: { name: string } };
export type SmsBulkSendPayload = {
  group_ids: (number | string)[];
  stakeholder_ids: (number | string)[];
  all_stakeholders: boolean;
  employee_ids: number[];
  all_employees: boolean;
  recipients: SmsBulkRecipient[];
  body: string;
};
export type SmsSkippedRecipient = { to?: string; name?: string; reason: string };
export type SmsBulkSendResponse = {
  message: string;
  results: SmsSendResult[];
  skipped: SmsSkippedRecipient[];
};

// The employee picker's search (GET /employees) and the employees it lists.
export type SmsEmployeeSearchParams = {
  gender?: string;
  department_ids?: (number | string)[];
  cost_center_ids?: (number | string)[];
  limit: number;
};
export type SmsEmployeeOption = {
  id: number;
  first_name: string;
  last_name: string;
  phone_number: string | null;
  gender: string;
};
export type SmsEmployeeSearchResult = { data?: SmsEmployeeOption[]; total?: number };
