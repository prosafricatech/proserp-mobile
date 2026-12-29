// The helpers live-repo SMS components define inline: SmsSendForm's parseRecipients and
// countSegments, SmsBulkSendForm's parseRawRecipients and PLACEHOLDERS, SmsMessageListItem's
// statusColor and SmsTransactionListItem's typeColor, plus the labels mobile adds for the
// statuses and types web shows as the backend sends them.

import dayjs from 'dayjs';
import type { SmsBulkRecipient } from '../../api/modules/sms/types';
import { dictionary } from '../../i18n';
import type { SmsChipTone } from './SmsChip';

const t = dictionary.admin.sms;

/** Web MAX_BODY_LENGTH (send) and the bulk template's max(918). */
export const MAX_BODY_LENGTH = 918;

/** Web SmsBulkSendForm PLACEHOLDERS, shown as `{name}` chips. */
export const BULK_PLACEHOLDERS = ['name', 'phone', 'email', 'gender'];

/** Web parseRecipients: split on new lines and commas, trimmed, blanks dropped, de-duplicated. */
export const parseRecipients = (raw: string): string[] =>
  Array.from(
    new Set(
      raw
        .split(/[\n,]/)
        .map((recipient) => recipient.trim())
        .filter(Boolean)
    )
  );

/**
 * Web countSegments: 70 characters a segment when any character is outside ASCII (web's
 * /[^\x00-\x7F]/), 160 otherwise.
 */
export const countSegments = (body: string) => {
  const isUnicode = /[\u0080-\uFFFF]/.test(body);
  const limit = isUnicode ? 70 : 160;
  return body.length === 0 ? 0 : Math.ceil(body.length / limit);
};

/** Web parseRawRecipients: one "phone" or "phone,name" a line. */
export const parseRawRecipients = (raw: string): SmsBulkRecipient[] =>
  raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [to, name] = line.split(',').map((part) => part.trim());
      return name ? { to, params: { name } } : { to };
    });

/** A status label: known values translated, any other as the backend sends it (as web). */
export const statusLabel = (status: string) =>
  (t.statuses as Record<string, string>)[status] ?? status;

/** Web statusColor (SmsMessageListItem). */
export const messageStatusTone = (status: string): SmsChipTone => {
  switch (status) {
    case 'delivered':
    case 'sent':
      return 'success';
    case 'failed':
      return 'error';
    default:
      return 'default';
  }
};

/** Web SmsSendForm's result chip: green when sent, red otherwise. */
export const sendResultTone = (status: string): SmsChipTone =>
  status === 'sent' ? 'success' : 'error';

/** A transaction type label: known types translated, any other as the backend sends it. */
export const transactionTypeLabel = (type: string) =>
  (t.transactionRow.types as Record<string, string>)[type] ?? type;

/** Web typeColor (SmsTransactionListItem). */
export const transactionTypeTone = (type: string): SmsChipTone => {
  switch (type) {
    case 'topup':
    case 'refund':
      return 'success';
    case 'deduction':
      return 'default';
    default:
      return 'warning';
  }
};

/** Web `new Date(value).toLocaleString()`: the local date and time. */
export const smsDateTime = (value: string) => dayjs(value).format('DD MMM YYYY, HH:mm:ss');
