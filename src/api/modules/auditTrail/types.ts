// Types of the organization audit trail (live-repo audits/audit-services.ts and the fields its
// AuditTrailPage, AuditActionGroupList and AuditEntryViewer read). Web types a row as
// Record<string, any>; the fields below are the ones web reads, all optional because the backend
// shapes differ between the activity trail, the auth trail and a record's history.

/** One changed field of an entry. `old_label` / `new_label` are set for relations. */
export type AuditChange = {
  field?: string;
  label?: string;
  old?: unknown;
  new?: unknown;
  old_label?: unknown;
  new_label?: unknown;
};

/** The record an entry is about (the Record section, the history target). */
export type AuditRecord = {
  id?: number | string;
  label?: string;
  name?: string;
  resource?: string;
  resource_id?: number | string;
};

/** The user who acted (web reads `user`, `actor` or `causer`). */
export type AuditActor = {
  id?: number | string;
  name?: string;
  email?: string;
};

/** One audit row: a list row, an entry (GET /audits/{id}) or a history entry. */
export type AuditRow = {
  id: number | string;
  request_id?: string | null;
  requestId?: string | null;
  event?: string;
  event_label?: string;
  created_at?: string;
  createdAt?: string;
  date?: string;
  user?: AuditActor | null;
  actor?: AuditActor | null;
  causer?: AuditActor | null;
  user_name?: string;
  record?: AuditRecord | null;
  resource?: string;
  resource_id?: number | string;
  record_id?: number | string;
  changes?: AuditChange[];
  context?: Record<string, unknown> | null;
  ip_address?: string;
  user_agent?: string;
};

/**
 * The list answer, as loose as web reads it: the rows in `data`, in `rows` or the answer itself,
 * the total in `total`, `meta.total` or `count`.
 */
export type AuditListResponse =
  | AuditRow[]
  | {
      data?: AuditRow[];
      rows?: AuditRow[];
      total?: number | string;
      meta?: { total?: number | string };
      count?: number | string;
    };

/** A record's history (web reads `data` only). */
export type AuditHistoryResponse = {
  data?: AuditRow[];
};

/** A filter option: a plain string or an object web reads label / value from. */
export type AuditFilterOption =
  | string
  | {
      label?: string;
      value?: string | number;
      name?: string;
      id?: string | number;
    };

/** GET /audits/filter-options. Web uses `events` (Action) and `resources` (Resource). */
export type AuditFilterOptions = {
  resources?: AuditFilterOption[];
  events?: AuditFilterOption[];
  users?: AuditFilterOption[];
};

/** The params the page sends (web listParams): `event` is web's Action filter. */
export type AuditQueryParams = {
  page?: number;
  limit?: number;
  keyword?: string;
  from?: string;
  to?: string;
  event?: string;
  resource?: string;
};
