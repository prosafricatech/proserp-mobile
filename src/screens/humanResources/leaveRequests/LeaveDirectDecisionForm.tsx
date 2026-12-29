import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { HelperText, TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import {
  leaveRequestsApi,
  type LeaveRequest,
} from '../../../api/modules/humanResources/leaveRequests/services';
import { useAuth } from '../../../auth/AuthProvider';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import HrDecisionDialog from '../HrDecisionDialog';

export type LeaveDirectDecisionMode = 'approve' | 'reject';

type Props = {
  mode: LeaveDirectDecisionMode;
  leaveRequest: LeaveRequest;
  onClose: () => void;
  onNotice: (message: string) => void;
};

const t = dictionary.hr.leaveRequests;

// Port of live-repo LeaveDirectDecisionForm: decide a request that has no approval chain.
export default function LeaveDirectDecisionForm({ mode, leaveRequest, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const isApprove = mode === 'approve';
  const [daysApproved, setDaysApproved] = useState(String(leaveRequest.days_requested || 1));
  const [remarks, setRemarks] = useState('');
  const [remarksError, setRemarksError] = useState('');
  const [daysError, setDaysError] = useState('');
  const [approvalDate, setApprovalDate] = useState(new Date().toISOString());
  const [errorMessage, setErrorMessage] = useState('');

  const mutation = useMutation({
    mutationFn: isApprove ? leaveRequestsApi.approve : leaveRequestsApi.reject,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'leaveRequests'],
      });
      onNotice(isApprove ? t.messages.approved : t.messages.rejected);
      onClose();
    },
    onError: (error) =>
      setErrorMessage(
        getErrorMessage(error, dictionary.hr.profileSectionsCommon.somethingWentWrong)
      ),
  });

  const submit = () => {
    if (!isApprove && !remarks.trim()) return setRemarksError(t.decision.remarksRequired);
    if (isApprove && (daysApproved === '' || Number(daysApproved) <= 0))
      return setDaysError(t.decision.daysRequired);
    setRemarksError('');
    setDaysError('');
    mutation.mutate({
      id: leaveRequest.id,
      days_approved: isApprove ? Number(daysApproved) : undefined,
      remarks: remarks || undefined,
      reviewed_at: approvalDate || undefined,
    });
  };

  return (
    <HrDecisionDialog
      title={t.decision.title}
      cancelLabel={t.decision.cancel}
      submitting={mutation.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      actions={[
        {
          label: isApprove ? t.decision.approve : t.decision.reject,
          color: isApprove ? palette.success : palette.error,
          onPress: submit,
        },
      ]}
    >
      {isApprove ? (
        <>
          <TextInput
            mode="outlined"
            label={t.decision.daysApproved}
            keyboardType="decimal-pad"
            value={daysApproved}
            error={!!daysError}
            onChangeText={(text) => {
              setDaysError('');
              setDaysApproved(text.replace(/[^0-9.]/g, ''));
            }}
          />
          {daysError ? <HelperText type="error">{daysError}</HelperText> : null}
        </>
      ) : null}
      <DateTimeInput
        label={isApprove ? t.decision.approvalDateTime : t.decision.rejectionDateTime}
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
