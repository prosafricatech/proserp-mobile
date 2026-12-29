// Port of live-repo audits/AuditActionGroupList.tsx (its AuditActionGroupCard): one request's
// card in the audit list. ProsRqList is the list around it (web's Card, its loading and empty
// states and its TablePagination). The phone layout is web's xs breakpoint: the time under the
// name, the actions on their own line at the right. Web's tooltips are the accessibility labels.
// A group of several entries expands (tap its summary or chevron) into one line per entry; tapping
// a line opens that entry.

import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Avatar, Card, Icon, IconButton, Text } from 'react-native-paper';
import type { AuditRecord, AuditRow } from '../../api/modules/auditTrail/types';
import { dictionary, format } from '../../i18n';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';
import AuditChip from './AuditChip';
import {
  eventChipColor,
  formatDateTime,
  initials,
  safeText,
  stringToColor,
  summarizeEntry,
  type AuditHistoryTarget,
  type AuditListGroup,
} from './auditHelpers';

const t = dictionary.admin.auditTrail;
const tips = dictionary.tooltips;

// Web theme action.hover: the expanded entries' background.
const ACTION_HOVER = { light: '#F5F7FA', dark: '#323b4f' };

const actorName = (row: AuditRow) =>
  row.user?.name || row.actor?.name || row.causer?.name || row.user_name || t.list.system;

const recordText = (row: AuditRow) => {
  const record: AuditRecord = row.record || {};
  const label = record.label || row.resource;
  const name = record.name;
  if (label && name) return `${label} — ${name}`;
  return label || name || null;
};

const historyTarget = (row: AuditRow): AuditHistoryTarget | null => {
  const resource = row.resource || row.record?.resource;
  const resourceId = row.resource_id || row.record?.resource_id || row.record_id;
  return resource && resourceId ? { resource: String(resource), id: String(resourceId) } : null;
};

type Props = {
  group: AuditListGroup;
  onViewEntry: (id: string) => void;
  onViewHistory?: (target: AuditHistoryTarget) => void;
};

export default function AuditActionGroupCard({ group, onViewEntry, onViewHistory }: Props) {
  const { palette, isDark } = useAppTheme();
  const [expanded, setExpanded] = useState(false);

  const { requestId, rows } = group;
  const primary = rows[0];
  const expandable = rows.length > 1 && !requestId.startsWith('single-');

  // The backend pages by action (request_id group), never splitting one across a page boundary,
  // so every sibling row is already here (web).
  const history = historyTarget(primary);
  const record = recordText(primary);
  const actor = actorName(primary);
  const entriesLabel = format(t.list.entries, { count: rows.length });

  const toggle = () => setExpanded((current) => !current);

  return (
    <Card
      mode="outlined"
      style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}
    >
      <View style={styles.header}>
        {/* Web: the whole row toggles the group. Here the summary and the chevron do; the
            action buttons stay separate, so screen readers reach each of them. */}
        <Pressable
          onPress={expandable ? toggle : undefined}
          disabled={!expandable}
          accessibilityRole={expandable ? 'button' : undefined}
          accessibilityState={expandable ? { expanded } : undefined}
          style={styles.summary}
        >
          <Avatar.Text
            size={30}
            label={initials(actor)}
            color={palette.background}
            style={{ backgroundColor: stringToColor(actor) }}
            labelStyle={styles.avatarLabel}
          />

          <View style={styles.flex}>
            <View style={styles.nameRow}>
              <Text style={[styles.actor, { color: palette.textPrimary }]}>{safeText(actor)}</Text>
              <AuditChip
                label={primary.event_label || primary.event || t.list.unknownEvent}
                tone={eventChipColor(primary.event)}
                variant="outlined"
              />
            </View>
            <Text style={[styles.mono, { color: palette.textSecondary }]}>
              {formatDateTime(primary.created_at || primary.createdAt || primary.date)}
            </Text>
            {record ? (
              <Text numberOfLines={1} style={[styles.caption, { color: palette.textSecondary }]}>
                {record}
              </Text>
            ) : null}
          </View>
        </Pressable>

        <View style={styles.actions}>
          {rows.length > 1 ? (
            <AuditChip label={entriesLabel} tone="default" variant="filled" mono />
          ) : null}

          <IconButton
            icon="eye-outline"
            size={20}
            accessibilityLabel={tips.viewEntry}
            onPress={() => onViewEntry(String(primary.id))}
            style={styles.iconButton}
          />

          {history && onViewHistory ? (
            <IconButton
              icon="history"
              size={20}
              accessibilityLabel={tips.viewResourceHistory}
              onPress={() => onViewHistory(history)}
              style={styles.iconButton}
            />
          ) : null}

          {expandable ? (
            <Pressable
              onPress={toggle}
              accessibilityRole="button"
              accessibilityLabel={entriesLabel}
              accessibilityState={{ expanded }}
              style={styles.toggle}
            >
              <View style={expanded ? styles.chevronOpen : undefined}>
                <Icon source="chevron-right" size={20} color={palette.textSecondary} />
              </View>
            </Pressable>
          ) : null}
        </View>
      </View>

      {expandable && expanded ? (
        <View
          style={[
            styles.entries,
            {
              borderTopColor: palette.divider,
              backgroundColor: isDark ? ACTION_HOVER.dark : ACTION_HOVER.light,
            },
          ]}
        >
          {rows.map((entry) => (
            <Pressable
              key={String(entry.id)}
              onPress={() => onViewEntry(String(entry.id))}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.entry,
                pressed ? { backgroundColor: palette.paper } : null,
              ]}
            >
              <Text style={[styles.mono, { color: palette.textSecondary }]}>
                {entry.record?.label || entry.resource || '—'}
              </Text>
              <Text style={{ color: palette.textPrimary }}>{summarizeEntry(entry)}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 8, borderRadius: 8, overflow: 'hidden' },
  header: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4, gap: 4 },
  summary: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 44 },
  avatarLabel: { fontSize: 12 },
  flex: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  actor: { fontFamily: fonts.semiBold },
  mono: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 12 },
  caption: { fontSize: 12 },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  iconButton: { margin: 0, width: 44, height: 44 },
  toggle: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chevronOpen: { transform: [{ rotate: '90deg' }] },
  entries: { borderTopWidth: 1, paddingHorizontal: 8, paddingVertical: 4 },
  entry: {
    minHeight: 44,
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 4,
  },
});
