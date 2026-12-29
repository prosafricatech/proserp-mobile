import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Appbar,
  Button,
  Chip,
  IconButton,
  Modal,
  Portal,
  Snackbar,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  leaveRequestsApi,
  type LeaveRequest,
} from '../../../api/modules/humanResources/leaveRequests/services';
import { useAuth } from '../../../auth/AuthProvider';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { dictionary } from '../../../i18n';
import { fonts, type Palette } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import LeaveApprovalActions from './LeaveApprovalActions';
import { leaveRequestHtml } from './leaveRequestHtml';
import LeaveRequestItemActions from './LeaveRequestItemActions';
import LeaveRequestPreview from './LeaveRequestPreview';

const t = dictionary.hr.leaveRequests;
const tips = dictionary.tooltips;
const statusLabels = t.status as Record<string, string>;

const statusColor = (status: string, palette: Palette) =>
  status === 'approved'
    ? palette.success
    : status === 'rejected'
      ? palette.error
      : status === 'cancelled'
        ? palette.textSecondary
        : palette.warning;

const approvalColor = (status: string, palette: Palette) =>
  status === 'rejected'
    ? palette.error
    : status === 'on hold'
      ? palette.warning
      : status === 'approved'
        ? palette.success
        : palette.info;

// Port of live-repo LeaveRequestsListItem: a summary row that expands into actions and the
// approval history (details load on expand, like the web accordion).
export default function LeaveRequestsListItem({ leaveRequest }: { leaveRequest: LeaveRequest }) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const [expanded, setExpanded] = useState(false);
  const [openPreview, setOpenPreview] = useState(false);
  const [openPrint, setOpenPrint] = useState(false);
  const [notice, setNotice] = useState('');

  const detailQuery = useQuery({
    queryKey: ['humanResources', organization?.id, 'leaveRequests', 'detail', leaveRequest.id],
    queryFn: () => leaveRequestsApi.show(leaveRequest.id),
    enabled: expanded,
  });
  const details = detailQuery.data ?? leaveRequest;
  const approvals = details.approvals || [];

  // status_label is backend-computed ("Waiting for {Role}" while a level is pending).
  const formattedStatus =
    leaveRequest.status_label ||
    statusLabels[leaveRequest.status] ||
    leaveRequest.status ||
    t.status.pending;
  const color = statusColor(leaveRequest.status, palette);
  const employeeName = `${leaveRequest.employee?.first_name ?? ''} ${leaveRequest.employee?.middle_name ?? ''} ${leaveRequest.employee?.last_name ?? ''}`;

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((value) => !value)}
        style={styles.summary}
      >
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>{employeeName.trim()}</Text>
          <IconButton
            icon={expanded ? 'minus' : 'plus'}
            size={16}
            mode="outlined"
            iconColor={expanded ? palette.primary : palette.textSecondary}
            onPress={() => setExpanded((value) => !value)}
          />
        </View>
        <Text style={{ color: palette.textSecondary }}>
          {leaveRequest.leave_type?.name ||
            t.list.typeFallback.replace('{id}', String(leaveRequest.leave_type_id))}
        </Text>
        <Text style={{ color: palette.textPrimary }}>
          {`${dayjs(leaveRequest.start_date).format('YYYY-MM-DD')} → ${dayjs(
            leaveRequest.end_date
          ).format('YYYY-MM-DD')} · ${
            leaveRequest.days_granted != null
              ? `${leaveRequest.days_granted}/${leaveRequest.days_requested}`
              : leaveRequest.days_requested
          }`}
        </Text>
        <Chip
          compact
          mode="outlined"
          style={[styles.chip, { borderColor: color }]}
          textStyle={{ color }}
        >
          {formattedStatus}
        </Chip>
      </Pressable>

      {expanded ? (
        <View style={[styles.details, { borderColor: palette.divider }]}>
          <View style={styles.actions}>
            <IconButton
              icon="file-eye-outline"
              size={20}
              iconColor={palette.primary}
              accessibilityLabel={tips.preview}
              onPress={() => setOpenPreview(true)}
            />
            <IconButton
              icon="printer-outline"
              size={20}
              iconColor={palette.primary}
              accessibilityLabel={tips.printLeaveApplicationForm}
              onPress={() => setOpenPrint(true)}
            />
            <LeaveRequestItemActions
              leaveRequest={leaveRequest}
              approvalsCount={approvals.length}
              onNotice={setNotice}
            />
          </View>
          {detailQuery.isLoading ? (
            <ActivityIndicator />
          ) : (
            <>
              {details.approval_chain_id && approvals.length === 0 ? (
                <View style={styles.actions}>
                  <LeaveApprovalActions leaveRequest={details} onNotice={setNotice} />
                </View>
              ) : null}
              <Text variant="labelLarge" style={{ color: palette.textSecondary }}>
                {t.list.approvalHistory}
              </Text>
              {approvals.length === 0 ? (
                <View style={[styles.info, { borderColor: palette.info }]}>
                  <Text style={{ color: palette.textPrimary }}>{t.list.noApprovals}</Text>
                </View>
              ) : (
                approvals.map((approval, index) => {
                  const status = (approval.status || 'pending').toLowerCase();
                  const chipColor = approvalColor(status, palette);
                  return (
                    <View
                      key={approval.id ?? index}
                      style={[styles.approval, { borderColor: palette.divider }]}
                    >
                      <View style={styles.approvalText}>
                        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                          {approval.approval_date ? readableDate(approval.approval_date) : ''}
                        </Text>
                        <Text style={{ color: palette.textPrimary }}>
                          {approval.creator?.name || ''}
                        </Text>
                        <Chip
                          compact
                          style={[styles.chip, { backgroundColor: chipColor }]}
                          textStyle={{ color: palette.primaryContrast }}
                        >
                          {statusLabels[status] ?? approval.status}
                        </Chip>
                      </View>
                      {index === approvals.length - 1 ? (
                        <LeaveApprovalActions
                          leaveRequest={details}
                          approval={approval}
                          onNotice={setNotice}
                        />
                      ) : null}
                    </View>
                  );
                })
              )}
            </>
          )}
        </View>
      ) : null}

      {openPreview ? (
        <Portal>
          <Modal
            visible
            onDismiss={() => setOpenPreview(false)}
            contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
          >
            <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
              <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
                <Appbar.Content title={t.list.applicationTitle} />
                <Appbar.Action
                  icon="close"
                  accessibilityLabel={t.list.close}
                  onPress={() => setOpenPreview(false)}
                />
              </Appbar.Header>
              <ScrollView contentContainerStyle={styles.previewContent}>
                <LeaveRequestPreview leaveRequest={details} />
              </ScrollView>
              <View style={[styles.footer, { borderColor: palette.divider }]}>
                <Button onPress={() => setOpenPreview(false)}>{t.list.close}</Button>
              </View>
            </SafeAreaView>
          </Modal>
        </Portal>
      ) : null}

      {openPrint && organization ? (
        <DocumentViewer
          title={t.pdf.title}
          fileName={`${t.list.applicationTitle} - ${employeeName.trim()}`}
          html={leaveRequestHtml(details, organization)}
          onDismiss={() => setOpenPrint(false)}
        />
      ) : null}
      <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
        {notice}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, marginBottom: 10, overflow: 'hidden' },
  summary: { padding: 12, gap: 4 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: fonts.semiBold, fontSize: 15, flexShrink: 1 },
  chip: { alignSelf: 'flex-start' },
  details: { borderTopWidth: 1, padding: 12, gap: 8 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap' },
  info: { borderWidth: 1, borderRadius: 10, padding: 12 },
  approval: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, paddingTop: 8 },
  approvalText: { flex: 1, gap: 4 },
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  previewContent: { padding: 16, paddingBottom: 32 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', padding: 8, borderTopWidth: 1 },
});
