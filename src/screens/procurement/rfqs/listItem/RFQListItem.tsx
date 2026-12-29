import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Badge, Chip, Icon, Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import { rfqsApi } from '../../../../api/modules/procurement/rfqs/services';
import type { RFQ, RFQListRow } from '../../../../api/modules/procurement/rfqs/types';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { ErrorState } from '../../../../components/common/ScreenState';
import { dictionary, format } from '../../../../i18n';
import { fonts, type Palette } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import RFQForm from '../form/RFQForm';
import { errorMessage, RfqModal, rfqStatusLabel, useRfqKeys } from '../rfqShared';
import RFQListItemAction from './RFQListItemAction';
import RFQListResponseTab from './RFQListResponseTab';

const t = dictionary.procurement.forms.rfqs;
const extra = dictionary.procurementExtra.rfqs;
const tips = dictionary.tooltips;

// Web statusColor: closed → success, sent → primary, canceled → default, anything else → info.
const statusColor = (status: string, palette: Palette) =>
  ({
    closed: palette.success,
    sent: palette.primary,
    canceled: palette.textSecondary,
  })[status] ?? palette.info;

function CountBadge({
  icon,
  count,
  color,
  label,
}: {
  icon: string;
  count: number;
  color: string;
  label: string;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.badgeWrap} accessible accessibilityLabel={`${label}: ${count}`}>
      <Icon source={icon} size={20} color={palette.textSecondary} />
      <Badge size={16} style={[styles.badge, { backgroundColor: color }]}>
        {count}
      </Badge>
    </View>
  );
}

// Port of live-repo procurement/rfqs/listItem/RFQListItem.tsx: an expandable card whose
// details (GET /rfqs/{id}) load on first expand.
export default function RFQListItem({ rfq }: { rfq: RFQListRow }) {
  const { palette } = useAppTheme();
  const keys = useRfqKeys();
  const queryClient = useQueryClient();
  const [expanded, setExpanded] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState('');

  // ---- Details (web ['rfqDetails', id], enabled while expanded) ----
  const detailQuery = useQuery({
    queryKey: keys.detail(rfq.id),
    queryFn: () => rfqsApi.show(rfq.id),
    enabled: expanded,
  });
  const details: RFQ = detailQuery.data ?? rfq;

  const statusRaw = String(details?.status || rfq?.status || 'draft');
  const itemsCount = details?.items_count || rfq?.items_count || 0;
  const responsesCount = details?.responses_count || rfq?.responses_count || 0;
  const reference = details?.reference || rfq?.reference || null;
  const rfqNo = details?.rfqNo || rfq?.rfqNo || `RFQ/${rfq.id}`;
  const rfqDate = details?.rfq_date || rfq?.rfq_date;
  const responseDeadline = details?.response_deadline || rfq?.response_deadline;
  const chipColor = statusColor(statusRaw.toLowerCase(), palette);

  // ---- Delete ----
  const deleteMutation = useMutation({
    mutationFn: () => rfqsApi.remove(rfq.id),
    onSuccess: (data) => {
      setConfirmDelete(false);
      setNotice(data?.message || extra.list.deleted);
      void queryClient.invalidateQueries({ queryKey: keys.list });
    },
    onError: (error) => {
      setConfirmDelete(false);
      setNotice(errorMessage(error, extra.detail.deleteFailed));
    },
  });

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((value) => !value)}
        style={styles.summary}
      >
        <Icon
          source={expanded ? 'minus-box-outline' : 'plus-box-outline'}
          size={22}
          color={expanded ? palette.primary : palette.textSecondary}
        />
        <View style={styles.summaryBody}>
          <View style={styles.row}>
            <Text
              numberOfLines={1}
              style={[styles.title, { color: palette.textPrimary }]}
              accessibilityLabel={`${tips.rfqNumber}: ${rfqNo}`}
            >
              {rfqNo}
            </Text>
            <Chip
              compact
              style={[styles.chip, { backgroundColor: chipColor }]}
              textStyle={[styles.chipText, { color: palette.primaryContrast }]}
              accessibilityLabel={`${tips.rfqStatus}: ${rfqStatusLabel(statusRaw)}`}
            >
              {rfqStatusLabel(statusRaw)}
            </Chip>
          </View>
          <Text
            variant="bodySmall"
            style={{ color: palette.textSecondary }}
            accessibilityLabel={`${tips.rfqDate}: ${readableDate(rfqDate, false)}`}
          >
            {readableDate(rfqDate, false)}
          </Text>
          {reference ? (
            <Text
              variant="bodySmall"
              style={{ color: palette.textSecondary }}
              accessibilityHint={tips.reference}
            >
              {format(extra.list.reference, { reference })}
            </Text>
          ) : null}
          <View style={styles.row}>
            <View accessibilityHint={tips.responseDeadline}>
              <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
                {extra.list.deadline}
              </Text>
              <Text style={{ color: palette.textPrimary }}>
                {readableDate(responseDeadline, false)}
              </Text>
            </View>
            <View style={styles.badges}>
              <CountBadge
                icon="package-variant-closed"
                count={itemsCount}
                color={palette.primary}
                label={tips.itemsCount}
              />
              <CountBadge
                icon="reply-outline"
                count={responsesCount}
                color={responsesCount > 0 ? palette.success : palette.textSecondary}
                label={tips.responsesCount}
              />
            </View>
          </View>
        </View>
      </Pressable>

      {expanded ? (
        <View style={[styles.details, { borderColor: palette.divider }]}>
          <RFQListItemAction
            rfqId={rfq.id}
            onEdit={() => setEditOpen(true)}
            onDelete={() => setConfirmDelete(true)}
          />

          {detailQuery.isLoading ? (
            <ProgressBar indeterminate />
          ) : detailQuery.isError ? (
            <ErrorState error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />
          ) : (
            <>
              {/* Web shows a single "Responses" tab here. */}
              <Text
                style={[styles.tab, { color: palette.primary, borderBottomColor: palette.primary }]}
              >
                {extra.list.responsesTab}
              </Text>
              <RFQListResponseTab details={details} rfqId={rfq.id} onNotice={setNotice} />
            </>
          )}
        </View>
      ) : null}

      {/* The edit form needs the RFQ lines, so it opens once the details have loaded. */}
      {editOpen && detailQuery.data ? (
        <RFQForm rfq={detailQuery.data} onDismiss={() => setEditOpen(false)} onSaved={setNotice} />
      ) : editOpen ? (
        <RfqModal
          title={t.form.titleEdit}
          closeLabel={t.common.cancel}
          onDismiss={() => setEditOpen(false)}
        >
          {detailQuery.isError ? (
            <ErrorState error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />
          ) : (
            <ProgressBar indeterminate />
          )}
        </RfqModal>
      ) : null}

      <ConfirmDialog
        visible={confirmDelete}
        title={extra.list.confirmDeleteTitle}
        message={extra.list.confirmDeleteMessage}
        confirming={deleteMutation.isPending}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => deleteMutation.mutate()}
      />

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, marginBottom: 10, overflow: 'hidden' },
  summary: { flexDirection: 'row', gap: 10, padding: 12, alignItems: 'flex-start' },
  summaryBody: { flex: 1, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontFamily: fonts.semiBold, fontSize: 15, flexShrink: 1 },
  chip: { alignSelf: 'flex-start' },
  chipText: { fontSize: 12 },
  badges: { flexDirection: 'row', gap: 16, paddingRight: 6 },
  badgeWrap: { paddingTop: 4, paddingRight: 4 },
  badge: { position: 'absolute', top: -2, right: -10 },
  details: { borderTopWidth: 1, padding: 12, gap: 10 },
  tab: {
    fontFamily: fonts.semiBold,
    textAlign: 'center',
    paddingVertical: 8,
    borderBottomWidth: 2,
  },
});
