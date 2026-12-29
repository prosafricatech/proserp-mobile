import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Appbar, Button, Chip, IconButton, Modal, Portal, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  myHrLeaveApi,
  type LeaveRequest,
} from '../../../../../api/modules/humanResources/myHr/leave/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import { Loading } from '../../../../../components/common/ScreenState';
import DocumentViewer from '../../../../../components/documents/DocumentViewer';
import { dictionary } from '../../../../../i18n';
import { fonts, type Palette } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { leaveRequestHtml } from '../../../leaveRequests/leaveRequestHtml';
import LeaveRequestPreview from '../../../leaveRequests/LeaveRequestPreview';

const t = dictionary.myHr.leaves.requests;

const statusColor = (status: string, palette: Palette) =>
  status === 'approved'
    ? palette.success
    : status === 'rejected'
      ? palette.error
      : status === 'cancelled'
        ? palette.textSecondary
        : palette.warning;

// Port of live-repo leaveRequests/MyHrLeaveRequestsListItem.tsx.
export default function MyHrLeaveRequestsListItem({
  leaveRequest,
}: {
  leaveRequest: LeaveRequest;
}) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser } = useAuth();
  const organization = authOrganization?.organization;
  const userName = authUser?.user?.name;
  const [openPreview, setOpenPreview] = useState(false);
  const [openPrint, setOpenPrint] = useState(false);

  const { data: leaveDetails, isLoading } = useQuery({
    queryKey: ['myHr', organization?.id, 'leaveRequest', leaveRequest.id],
    queryFn: () => myHrLeaveApi.leaveRequest(leaveRequest.id),
    enabled: openPrint || openPreview,
  });
  const details = leaveDetails || leaveRequest;

  // status_label is backend-computed ("Waiting for {Role}" while a level is pending).
  const formattedStatus =
    leaveRequest.status_label ||
    (leaveRequest.status === 'in_review'
      ? t.statuses.inReview
      : leaveRequest.status === 'approved'
        ? t.statuses.approved
        : leaveRequest.status === 'cancelled'
          ? t.statuses.cancelled
          : leaveRequest.status === 'rejected'
            ? t.statuses.rejected
            : leaveRequest.status || t.statuses.pending);
  const color = statusColor(leaveRequest.status, palette);

  const cell = (label: string, value: React.ReactNode) => (
    <View style={styles.cell}>
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
    </View>
  );

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <View style={styles.row}>
        <Text style={[styles.title, { color: palette.textPrimary }]}>
          {leaveRequest.leave_type?.name ||
            t.typeNumber.replace('{id}', String(leaveRequest.leave_type_id))}
        </Text>
        <View style={styles.actions}>
          <IconButton
            icon="file-eye-outline"
            size={20}
            iconColor={palette.primary}
            accessibilityLabel={t.preview}
            onPress={() => setOpenPreview(true)}
          />
          <IconButton
            icon="printer-outline"
            size={20}
            iconColor={palette.primary}
            accessibilityLabel={t.print}
            onPress={() => setOpenPrint(true)}
          />
        </View>
      </View>
      <View style={styles.grid}>
        {cell(t.startDate, dayjs(leaveRequest.start_date).format('YYYY-MM-DD'))}
        {cell(t.endDate, dayjs(leaveRequest.end_date).format('YYYY-MM-DD'))}
        {cell(
          t.days,
          leaveRequest.days_granted != null
            ? `${leaveRequest.days_granted}/${leaveRequest.days_requested}`
            : leaveRequest.days_requested
        )}
      </View>
      <Chip
        compact
        mode="outlined"
        style={[styles.chip, { borderColor: color }]}
        textStyle={{ color }}
      >
        {formattedStatus}
      </Chip>

      {openPreview ? (
        <Portal>
          <Modal
            visible
            onDismiss={() => setOpenPreview(false)}
            contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
          >
            <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
              <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
                <Appbar.Content title={t.yourLeaveRequest} />
                <Appbar.Action
                  icon="close"
                  accessibilityLabel={t.close}
                  onPress={() => setOpenPreview(false)}
                />
              </Appbar.Header>
              {isLoading ? (
                <Loading />
              ) : (
                <ScrollView contentContainerStyle={styles.previewContent}>
                  <LeaveRequestPreview leaveRequest={details} title={t.yourLeaveRequest} />
                </ScrollView>
              )}
              <View style={[styles.footer, { borderColor: palette.divider }]}>
                <Button onPress={() => setOpenPreview(false)}>{t.close}</Button>
              </View>
            </SafeAreaView>
          </Modal>
        </Portal>
      ) : null}

      {openPrint && organization ? (
        <DocumentViewer
          title={dictionary.leaveRequests.pdf.title}
          fileName={`Leave Application - ${userName || 'Employee'}`}
          html={isLoading ? null : leaveRequestHtml(details, organization, userName)}
          onDismiss={() => setOpenPrint(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 10, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: fonts.semiBold, fontSize: 15, flexShrink: 1 },
  actions: { flexDirection: 'row' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  cell: { width: '33%' },
  chip: { alignSelf: 'flex-start' },
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  previewContent: { padding: 16, paddingBottom: 32 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', padding: 8, borderTopWidth: 1 },
});
