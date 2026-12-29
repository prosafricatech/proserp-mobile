import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { HelperText, Text, TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  leaveRequestsApi,
  type LeaveApprovalPayload,
  type LeaveRequest,
  type LeaveRequestApproval,
} from '../../../api/modules/humanResources/leaveRequests/services';
import { useAuth } from '../../../auth/AuthProvider';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import HrDecisionDialog from '../HrDecisionDialog';
import { computeLeaveDays } from './leaveDayCount';
import {
  formatBalancePeriod,
  getNextPendingLeaveLevel,
  type LeaveApprovalDecision,
} from './leaveApproval';

type Props = {
  isEditMode: boolean;
  leaveRequest: LeaveRequest;
  approval?: LeaveRequestApproval;
  onClose: () => void;
  onNotice: (message: string) => void;
};

const t = dictionary.hr.leaveRequests;

const formatDays = (n: number | null | undefined) =>
  (Number(n) === 1 ? t.dayCountOne : t.dayCountMany).replace('{n}', String(n ?? 0));

// Port of live-repo LeaveApprovalDialog: one chain-level decision. The approver may move the
// dates anywhere, but the day count may only shrink from one level to the next.
export default function LeaveApprovalDialog({
  isEditMode,
  leaveRequest,
  approval,
  onClose,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();

  const approvals = leaveRequest.approvals || [];
  const priorApproval = isEditMode
    ? approvals[approvals.length - 2]
    : approvals[approvals.length - 1];
  const ceilingDays = priorApproval?.days_approved ?? leaveRequest.days_requested;
  const defaultStartDate = priorApproval?.approved_start_date ?? leaveRequest.start_date;
  const defaultEndDate = priorApproval?.approved_end_date ?? leaveRequest.end_date;

  const [startDate, setStartDate] = useState(approval?.approved_start_date || defaultStartDate);
  const [endDate, setEndDate] = useState(approval?.approved_end_date || defaultEndDate);
  const [remarks, setRemarks] = useState(approval?.remarks || '');
  const [remarksError, setRemarksError] = useState('');
  const [datesError, setDatesError] = useState('');
  const [approvalDate, setApprovalDate] = useState(
    approval?.approval_date ? String(approval.approval_date) : new Date().toISOString()
  );
  const [errorMessage, setErrorMessage] = useState('');

  const pendingLevel = getNextPendingLeaveLevel(leaveRequest);
  // Days approved always follows the chosen dates, like days_requested on submission.
  const daysApproved = computeLeaveDays(
    startDate,
    endDate,
    !!leaveRequest.leave_type?.excludes_saturday,
    !!leaveRequest.leave_type?.excludes_sunday
  );
  const balance = leaveRequest.leave_balance;
  const remainingDays = balance?.remaining_days ?? null;
  const wouldExceedBalance =
    !!balance?.has_allocation && daysApproved != null && daysApproved > (remainingDays ?? 0);

  // ---- Save the decision (new or edited) ----
  const mutation = useMutation({
    mutationFn: (payload: LeaveApprovalPayload) =>
      isEditMode
        ? leaveRequestsApi.updateApproval(approval!.id!, payload)
        : leaveRequestsApi.addApproval({
            ...payload,
            leave_request_id: leaveRequest.id,
            chain_level_id: Number(pendingLevel?.id),
          }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'leaveRequests'],
      });
      onNotice(isEditMode ? t.messages.approvalUpdated : t.messages.approvalRecorded);
      onClose();
    },
    onError: (error) =>
      setErrorMessage(
        getErrorMessage(error, dictionary.hr.profileSectionsCommon.somethingWentWrong)
      ),
  });

  const handleDecision = (status: LeaveApprovalDecision) => {
    if (status === 'rejected' && !remarks.trim()) {
      setRemarksError(t.decision.remarksRequired);
      return;
    }
    if (status === 'approved') {
      if (!startDate || !endDate) return setDatesError(t.approvalDialog.datesRequired);
      if (dayjs(endDate).isBefore(dayjs(startDate)))
        return setDatesError(t.approvalDialog.endBeforeStart);
      if (!daysApproved || daysApproved <= 0) return setDatesError(t.approvalDialog.noDaysGranted);
      if (daysApproved > Number(ceilingDays))
        return setDatesError(t.approvalDialog.exceedsMax.replace('{max}', String(ceilingDays)));
    }
    setRemarksError('');
    setDatesError('');
    if (isEditMode && !approval?.id) return setErrorMessage(t.messages.approvalNotFound);
    if (!isEditMode && !Number(pendingLevel?.id))
      return setErrorMessage(t.messages.pendingLevelNotFound);
    const approved = status === 'approved';
    mutation.mutate({
      status,
      days_approved: approved ? (daysApproved ?? undefined) : undefined,
      approved_start_date: approved ? startDate : undefined,
      approved_end_date: approved ? endDate : undefined,
      remarks,
      approval_date: approvalDate || undefined,
    });
  };

  const balanceText = balance
    ? balance.has_allocation
      ? t.approvalDialog.balance
          .replace('{period}', formatBalancePeriod(balance))
          .replace('{used}', String(balance.used_days))
          .replace('{allocated}', String(balance.allocated_days))
          .replace('{remaining}', formatDays(balance.remaining_days)) +
        (balance.carried_forward_days > 0
          ? ` ${t.approvalDialog.carryIncludes.replace(
              '{days}',
              formatDays(balance.carried_forward_days)
            )}${
              balance.carry_forward_expires_at
                ? t.approvalDialog.carryUntil.replace('{date}', balance.carry_forward_expires_at)
                : ''
            }`
          : '')
      : t.approvalDialog.noAllocation.replace('{date}', String(leaveRequest.start_date))
    : '';

  const toDate = (value: string | null) => (value ? dayjs(value).format('YYYY-MM-DD') : '');

  return (
    <HrDecisionDialog
      title={isEditMode ? t.decision.editTitle : t.decision.title}
      cancelLabel={t.decision.cancel}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      actions={[
        {
          label: t.decision.reject,
          color: palette.error,
          onPress: () => handleDecision('rejected'),
        },
        {
          label: t.decision.approve,
          color: palette.success,
          disabled: wouldExceedBalance,
          onPress: () => handleDecision('approved'),
        },
      ]}
    >
      {balance ? (
        <View
          style={[
            styles.alert,
            { borderColor: balance.has_allocation ? palette.info : palette.warning },
          ]}
        >
          <Text style={{ color: palette.textPrimary }}>{balanceText}</Text>
        </View>
      ) : null}
      {wouldExceedBalance ? (
        <View style={[styles.alert, { borderColor: palette.error }]}>
          <Text style={{ color: palette.error }}>
            {t.approvalDialog.exceedsBalance
              .replace('{days}', formatDays(daysApproved))
              .replace('{remaining}', String(remainingDays))}
          </Text>
        </View>
      ) : null}
      <DateTimeInput
        label={t.approvalDialog.approvedStartDate}
        withTime={false}
        value={startDate || null}
        error={datesError ? ' ' : undefined}
        onChange={(value) => {
          setDatesError('');
          setStartDate(toDate(value));
        }}
      />
      <DateTimeInput
        label={t.approvalDialog.approvedEndDate}
        withTime={false}
        value={endDate || null}
        error={datesError ? ' ' : undefined}
        onChange={(value) => {
          setDatesError('');
          setEndDate(toDate(value));
        }}
      />
      <HelperText type={datesError ? 'error' : 'info'}>
        {datesError ||
          t.approvalDialog.daysHint
            .replace('{days}', formatDays(daysApproved ?? 0))
            .replace('{max}', formatDays(ceilingDays))}
      </HelperText>
      <DateTimeInput
        label={t.decision.approvalDateTime}
        value={approvalDate || null}
        onChange={(value) => setApprovalDate(value ?? '')}
      />
      <TextInput
        mode="outlined"
        label={t.decision.remarks}
        multiline
        numberOfLines={2}
        value={remarks}
        error={!!remarksError}
        onChangeText={(text) => {
          setRemarksError('');
          setRemarks(text);
        }}
      />
      {remarksError ? <HelperText type="error">{remarksError}</HelperText> : null}
    </HrDecisionDialog>
  );
}

const styles = StyleSheet.create({
  alert: { borderWidth: 1, borderRadius: 10, padding: 12 },
});
