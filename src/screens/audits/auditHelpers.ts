// Port of live-repo audits/audit-helpers.ts: the audit trail's pure helpers (the loose list
// answer, dates, filter options, request groups, event tones, change summaries and the actor
// avatar). Dates use dayjs with web's en-US formats (web: Date.toLocaleString('en-US')).

import dayjs from 'dayjs';
import type {
  AuditChange,
  AuditFilterOption,
  AuditListResponse,
  AuditRow,
} from '../../api/modules/auditTrail/types';
import { dictionary, format } from '../../i18n';

const t = dictionary.admin.auditTrail;

/** Web getRows(): the rows in `data`, in `rows`, or the answer itself when it is a list. */
export const getRows = (payload?: AuditListResponse | null): AuditRow[] => {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.data)) return payload.data;
  if (Array.isArray(payload.rows)) return payload.rows;
  return [];
};

/** Web getTotal(): `total`, `meta.total` or `count`, else the number of rows. */
export const getTotal = (payload: AuditListResponse | null | undefined, rowsCount: number) => {
  const total = Array.isArray(payload)
    ? undefined
    : (payload?.total ?? payload?.meta?.total ?? payload?.count);
  const value = Number(total ?? rowsCount ?? 0);
  return Number.isFinite(value) ? value : rowsCount;
};

/** Web formatDateTime(): "Dec 24, 2026, 09:05:33 PM"; '-' when empty, the value itself if not a date. */
export const formatDateTime = (value?: string) => {
  if (!value) return '-';
  const date = dayjs(value);
  if (!date.isValid()) return value;
  return date.format('MMM D, YYYY, hh:mm:ss A');
};

/** Web formatDate(): "Dec 24, 2026"; '-' when empty, the value itself if not a date. */
export const formatDate = (value?: string) => {
  if (!value) return '-';
  const date = dayjs(value);
  if (!date.isValid()) return value;
  return date.format('MMM D, YYYY');
};

/** Web safeText(): '-' when empty, JSON for objects, otherwise the text. */
export const safeText = (value: unknown) => {
  if (value === null || value === undefined || value === '') return '-';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

export type AuditOption = { label: string; value: string };

/** Web mapOption(): a filter option from a string or a { label, value, name, id } object. */
export const mapOption = (option: AuditFilterOption): AuditOption => {
  if (typeof option === 'string') {
    return { label: option, value: option };
  }
  return {
    label: String(option?.label || option?.name || option?.value || '-'),
    value: String(option?.value || option?.id || option?.label || option?.name || ''),
  };
};

export type AuditGroup = { requestId: string; rows: AuditRow[] };

/** Web groupByRequest(): rows grouped by the request that made them, in first-seen order. */
export const groupByRequest = (rows: AuditRow[]): AuditGroup[] => {
  const map = new Map<string, AuditRow[]>();
  const order: string[] = [];

  rows.forEach((row) => {
    const key = String(row.request_id || row.requestId || `single-${row.id}`);
    const group = map.get(key);
    if (group) {
      group.push(row);
    } else {
      map.set(key, [row]);
      order.push(key);
    }
  });

  return order.map((key) => ({ requestId: key, rows: map.get(key) ?? [] }));
};

/**
 * A group as the list shows it. Mobile: `key` adds the page number, so the list keys stay unique
 * even if a request's rows were split by a page break (web shows one page at a time).
 */
export type AuditListGroup = AuditGroup & { key: string };

/** The record a history button opens (web historyTarget()). */
export type AuditHistoryTarget = { resource: string; id: string };

/** A web MUI colour name: the event chip's colour. */
export type AuditTone = 'success' | 'error' | 'info' | 'primary' | 'default';

/** Web eventChipColor(). */
export const eventChipColor = (event?: string): AuditTone => {
  if (!event) return 'default';
  if (event === 'created') return 'success';
  if (event === 'deleted') return 'error';
  if (event === 'updated') return 'info';
  if (event.toLowerCase().includes('fail')) return 'error';
  return 'primary';
};

/** Web summarizeEntry(): an entry's first two changes on one line, for an expanded group. */
export const summarizeEntry = (entry: AuditRow): string => {
  const changes = entry.changes || [];
  if (changes.length === 0) {
    return entry.event_label || entry.event || '—';
  }

  const describe = (change: AuditChange) => {
    const label = change.label || change.field || '—';
    const oldVal = safeText(change.old_label ?? change.old);
    const newVal = safeText(change.new_label ?? change.new);

    if (entry.event === 'created') return `${label}: ${newVal}`;
    if (entry.event === 'deleted') return `${label}: ${oldVal}`;
    return `${label} ${oldVal} → ${newVal}`;
  };

  const shown = changes.slice(0, 2).map(describe);
  const remainder = changes.length - shown.length;

  return remainder > 0
    ? `${shown.join(' · ')} ${format(t.list.moreChanges, { count: remainder })}`
    : shown.join(' · ');
};

const AVATAR_PALETTE = [
  '#6a5a2f',
  '#3c6e8f',
  '#a35a2a',
  '#4a5a4a',
  '#7a4a5a',
  '#3e5a7a',
  '#8a6a3a',
  '#5a7a6a',
];

/** Web stringToColor(): the actor avatar's colour, the same for the same name. */
export const stringToColor = (value?: string): string => {
  const source = value || '?';
  let hash = 0;
  for (let i = 0; i < source.length; i += 1) {
    hash = source.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
};

/** Web initials(): the first and last name's first letters. */
export const initials = (name?: string): string => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
};
