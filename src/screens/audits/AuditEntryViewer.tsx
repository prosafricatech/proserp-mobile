// Port of live-repo audits/AuditEntryViewer.tsx: one audit entry, in the entry dialog and in each
// card of the resource history. The failed banner, the event and request chips, the record, the
// user (name, email, IP, user agent), the timestamp, the changes (old → new, relations, amounts
// and prices in TZS, dates) and the context. Phone layout: web's xs breakpoint. Web's user agent
// tooltip: tap the shortened user agent to show it in full.

import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Avatar, Divider, Icon, Text } from 'react-native-paper';
import type {
  AuditActor,
  AuditChange,
  AuditRecord,
  AuditRow,
} from '../../api/modules/auditTrail/types';
import { dictionary, format } from '../../i18n';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';
import AuditChip from './AuditChip';
import { formatDate, formatDateTime } from './auditHelpers';

const t = dictionary.admin.auditTrail;

// Web theme error.light and success.light (the same in light and dark).
const ERROR_LIGHT = '#FF6A70';
const SUCCESS_LIGHT = '#07ab2d';

// Web formatCurrency(): whole TZS in en-US, e.g. "TZS 1,500".
const formatCurrency = (value: number) => {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'TZS',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return `TZS ${Math.round(value).toLocaleString('en-US')}`;
  }
};

// Web formatValue(): '—' when empty, amounts and prices in TZS, dates as "Dec 24, 2026".
const formatValue = (value: unknown, field?: string) => {
  if (value === null || value === undefined) return '—';
  const name = field?.toLowerCase();
  if (name?.includes('amount') || name?.includes('price')) {
    if (typeof value === 'number') return formatCurrency(value);
  }
  if (name?.includes('date') && typeof value === 'string' && value.includes('-')) {
    return formatDate(value);
  }
  return String(value);
};

// Web: "created_by" → "Created By".
const contextLabel = (key: string) =>
  key.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

type Props = {
  data: AuditRow | null | undefined;
};

export default function AuditEntryViewer({ data }: Props) {
  const { palette } = useAppTheme();
  const [userAgentOpen, setUserAgentOpen] = useState(false);

  if (!data) return null;

  const isFailed = data.context?.failed === true;
  const record: AuditRecord = data.record || {};
  const user: AuditActor = data.user || {};
  const changes: AuditChange[] = data.changes || [];
  const hasChanges = changes.length > 0;

  const eventType = data.event || '';
  const isCreated = eventType === 'created';
  const isUpdated = eventType === 'updated';
  const isDeleted = eventType === 'deleted';

  const box = [styles.box, { borderColor: palette.divider, backgroundColor: palette.background }];
  const caption = [styles.caption, { color: palette.textSecondary }];

  const section = (icon: string, label: string) => (
    <View style={styles.sectionLabel}>
      <Icon source={icon} size={14} color={palette.textSecondary} />
      <Text style={caption}>{label}</Text>
    </View>
  );

  return (
    <View style={styles.viewer}>
      {isFailed ? (
        <View style={styles.failed} accessibilityRole="alert">
          <Icon source="information-outline" size={22} color="#FFFFFF" />
          <Text style={styles.failedText}>{t.entry.failed}</Text>
        </View>
      ) : null}

      <View style={styles.chips}>
        <AuditChip
          label={data.event_label || data.event || t.list.unknownEvent}
          tone={isFailed ? 'error' : isCreated ? 'success' : isDeleted ? 'error' : 'primary'}
          variant="filled"
          strong
        />
        <AuditChip
          label={format(t.entry.request, { id: data.request_id || t.entry.notAvailable })}
          tone="default"
          variant="outlined"
          mono
        />
      </View>

      <Divider />

      {record.id ? (
        <View>
          {section('file-document-outline', t.entry.record)}
          <View style={box}>
            <Text style={caption}>{t.entry.type}</Text>
            <Text style={[styles.value, { color: palette.textPrimary }]}>
              {record.label || record.resource || '—'}
            </Text>
            <Text style={[caption, styles.gapAbove]}>{t.entry.name}</Text>
            <Text style={[styles.value, { color: palette.textPrimary }]}>{record.name || '—'}</Text>
          </View>
        </View>
      ) : null}

      {/* Web: always shown (an entry without a user shows "System"). */}
      <View>
        {section('account-outline', t.entry.user)}
        <View style={box}>
          <View style={styles.userRow}>
            <Avatar.Text
              size={32}
              label={user.name?.charAt(0) || '?'}
              color={palette.background}
              style={{ backgroundColor: palette.primary }}
            />
            <View style={styles.flex}>
              <Text style={[styles.value, { color: palette.textPrimary }]}>
                {user.name || t.list.system}
              </Text>
              {user.email ? <Text style={caption}>{user.email}</Text> : null}
            </View>
          </View>

          {data.ip_address ? (
            <View style={styles.gapAbove}>
              <View style={styles.sectionLabel}>
                <Icon source="cellphone-information" size={14} color={palette.textSecondary} />
                <Text style={caption}>{t.entry.ip}</Text>
              </View>
              <Text style={[styles.mono, { color: palette.textPrimary }]}>{data.ip_address}</Text>
            </View>
          ) : null}

          {data.user_agent ? (
            <Pressable
              onPress={() => setUserAgentOpen((open) => !open)}
              accessibilityRole="button"
              accessibilityLabel={data.user_agent}
              accessibilityState={{ expanded: userAgentOpen }}
              style={[styles.userAgent, { borderTopColor: palette.divider }]}
            >
              <Text
                numberOfLines={userAgentOpen ? undefined : 1}
                style={[styles.mono, styles.small, { color: palette.textSecondary }]}
              >
                {data.user_agent}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View>
        {section('calendar-outline', t.entry.timestamp)}
        <View style={box}>
          <Text style={{ color: palette.textPrimary }}>{formatDateTime(data.created_at)}</Text>
        </View>
      </View>

      {hasChanges ? (
        <View>
          {section('arrow-right', format(t.entry.changes, { count: changes.length }))}
          <View style={styles.changes}>
            {changes.map((change, index) => {
              const hasOldLabel = change.old_label !== undefined && change.old_label !== null;
              const hasNewLabel = change.new_label !== undefined && change.new_label !== null;

              const oldDisplay = hasOldLabel ? change.old_label : change.old;
              const newDisplay = hasNewLabel ? change.new_label : change.new;

              const isCreatedField = isCreated && change.old === null && change.new !== null;
              const isDeletedField = isDeleted && change.old !== null && change.new === null;

              const oldValue = formatValue(oldDisplay, change.field);
              const newValue = formatValue(newDisplay, change.field);

              return (
                <View
                  key={index}
                  style={[
                    styles.box,
                    // WEB-QUIRK: web asks for success.50 / error.50 backgrounds, which its theme
                    // does not have, so a created or deleted field keeps the paper background
                    // (only its border is coloured).
                    isCreatedField || isDeletedField
                      ? {
                          backgroundColor: palette.paper,
                          borderColor: isCreatedField ? SUCCESS_LIGHT : ERROR_LIGHT,
                        }
                      : { backgroundColor: palette.background, borderColor: palette.divider },
                  ]}
                >
                  <View style={styles.changeRow}>
                    <Text style={[styles.changeLabel, { color: palette.textPrimary }]}>
                      {change.label || change.field || '—'}
                    </Text>

                    {isCreated ? (
                      <Text style={[styles.value, { color: palette.success }]}>{newValue}</Text>
                    ) : null}

                    {isDeleted ? (
                      <Text style={[styles.value, { color: palette.error }]}>{oldValue}</Text>
                    ) : null}

                    {isUpdated && change.old !== null && change.new !== null ? (
                      <>
                        <Text style={{ color: palette.textSecondary }}>{oldValue}</Text>
                        <Icon source="arrow-right-thin" size={20} color={palette.primary} />
                        <Text style={[styles.value, { color: palette.primary }]}>{newValue}</Text>
                      </>
                    ) : null}

                    {isUpdated && change.old === null && change.new !== null ? (
                      <Text style={{ color: palette.success }}>{newValue}</Text>
                    ) : null}

                    {isUpdated && change.old !== null && change.new === null ? (
                      <Text style={{ color: palette.error }}>{oldValue}</Text>
                    ) : null}

                    {hasOldLabel || hasNewLabel ? (
                      <AuditChip
                        label={t.entry.relation}
                        tone="default"
                        variant="outlined"
                        style={styles.relation}
                      />
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* WEB-QUIRK: the box shows whenever the context has keys, even when its only keys are
          `failed` and `response_status`, which are never listed (it stays empty). */}
      {data.context && Object.keys(data.context).length > 0 ? (
        <View>
          {section('information-outline', t.entry.context)}
          <View style={[box, styles.contextRows]}>
            {Object.entries(data.context).map(([key, value]) => {
              if (key === 'failed' || key === 'response_status') return null;
              return (
                <View key={key} style={styles.contextRow}>
                  <Text style={[caption, styles.contextKey]}>{contextLabel(key)}</Text>
                  <Text style={[styles.flex, { color: palette.textPrimary }]}>
                    {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  viewer: { gap: 20, paddingVertical: 8 },
  failed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 4,
    backgroundColor: ERROR_LIGHT,
  },
  failedText: { flex: 1, color: '#FFFFFF', fontFamily: fonts.bold },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  sectionLabel: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 },
  caption: { fontSize: 12 },
  box: { borderWidth: 1, borderRadius: 4, padding: 16 },
  value: { fontFamily: fonts.medium },
  gapAbove: { marginTop: 12 },
  flex: { flex: 1, minWidth: 0 },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  mono: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) },
  small: { fontSize: 12 },
  userAgent: { marginTop: 12, paddingTop: 8, borderTopWidth: 1, minHeight: 44 },
  changes: { gap: 8 },
  changeRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  changeLabel: { fontFamily: fonts.bold, minWidth: 120 },
  relation: { marginLeft: 'auto' },
  contextRows: { gap: 4 },
  contextRow: { flexDirection: 'row', gap: 16 },
  contextKey: { minWidth: 120 },
});
