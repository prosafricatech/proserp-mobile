// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/certificatesTab/
// CertificateApprovalDialog.tsx: record a decision on a certificate in review (Approve / Hold at
// the pending level, or Return it to the requester), or change your own latest decision.
// Approve / Hold are a signature at a level, so only a holder of that level's role sees them;
// anyone who can open the dialog can Return.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../../../../api/client';
import { certificatesApi } from '../../../../../../../api/modules/projectManagement/certificates/services';
import type {
  ApprovalDecision,
  ApprovalPayload,
  Certificate,
  CertificateApproval,
} from '../../../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../../../components/common/FullScreenDialog';
import DateTimeInput from '../../../../../../../components/form/DateTimeInput';
import { dictionary, format } from '../../../../../../../i18n';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../../../projectQueries';
import { getLatestCurrentApproval } from '../../../../../shared/currentApprovalCycle';
import { getNextPendingCertificateApprovalLevel } from './certificateApprovalRules';
import { LineTextField } from './form/LineFields';

const t = dictionary.projectManagement.certificates;
const common = dictionary.projectManagement.core.common;

type Props = {
  certificate: Certificate;
  // Edit this decision (the signed-in user's own latest one) instead of recording a new one.
  approval?: CertificateApproval;
  onClose: () => void;
  onNotice: (message: string, isError?: boolean) => void;
};

export default function CertificateApprovalDialog({
  certificate,
  approval,
  onClose,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, hasOrganizationRole } = useAuth();
  const queryClient = useQueryClient();

  // Web resets these whenever the dialog opens; mobile mounts the dialog only while it is open.
  // WEB-QUIRK: changing a decision starts from now, not from the decision's own date.
  const [remarks, setRemarks] = useState(approval?.remarks || '');
  const [remarksError, setRemarksError] = useState('');
  const [approvalDate, setApprovalDate] = useState(() => dayjs().toISOString());
  const [notice, setNotice] = useState('');

  const pendingLevel = getNextPendingCertificateApprovalLevel(certificate);
  // Changing a decision acts at the level it was made at, so that level's role decides.
  const decisionLevel = approval
    ? certificate.approval_chain?.levels?.find(
        (level) => Number(level.id) === Number(approval.approval_chain_level_id)
      )
    : pendingLevel;
  const pendingRoleName = decisionLevel?.role?.name || '';
  const canDecide = !!decisionLevel && (!pendingRoleName || hasOrganizationRole(pendingRoleName));
  const latestApproval = getLatestCurrentApproval(certificate.approvals);

  // ---------- record / change the decision ----------
  const decisionMutation = useMutation({
    mutationFn: (values: ApprovalPayload) =>
      approval?.id != null
        ? certificatesApi.updateApproval(approval.id, values)
        : certificatesApi.addApproval(values),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: projectKeys.certificates.all(authOrganization?.organization.id),
      });
      onNotice(data?.message || t.approvalRecorded);
      onClose();
    },
    onError: (error) => setNotice(getErrorMessage(error, t.somethingWentWrong)),
  });

  const handleDecision = (status: ApprovalDecision) => {
    if (status !== 'returned' && !canDecide) return;
    // A return is not a change to a decision: it is the requester's to act on.
    if (approval && status === 'returned') return;
    if (status !== 'approved' && !remarks.trim()) {
      setRemarksError(t.remarksRequired);
      return;
    }
    setRemarksError('');

    if (approval) {
      decisionMutation.mutate({
        status,
        remarks: remarks.trim() || undefined,
        approval_date: approvalDate || undefined,
      });
      return;
    }

    // A return can come from any point of the chain's progress, where there may be no next
    // level: it falls back to the level of the latest decision, or the chain's first level.
    const chainLevelId =
      status === 'returned'
        ? Number(
            pendingLevel?.id ||
              latestApproval?.approval_chain_level_id ||
              certificate.approval_chain?.levels?.[0]?.id
          )
        : Number(pendingLevel?.id);
    if (!chainLevelId) {
      setNotice(t.pendingLevelNotFound);
      return;
    }
    // Web sends the remarks as typed here (trimmed only when a decision is changed).
    decisionMutation.mutate({
      certificate_id: certificate.id,
      chain_level_id: chainLevelId,
      status,
      remarks,
      approval_date: approvalDate || undefined,
    });
  };

  const submitting = decisionMutation.isPending;

  return (
    <FullScreenDialog
      title={approval ? t.changeMyDecision : t.certificateApproval}
      closeLabel={common.cancel}
      onDismiss={onClose}
      dismissable={!submitting}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={
        <>
          <Button onPress={onClose} disabled={submitting}>
            {common.cancel}
          </Button>
          {!approval ? (
            <Button
              mode="contained"
              buttonColor={palette.info}
              textColor={palette.primaryContrast}
              loading={submitting}
              disabled={submitting}
              onPress={() => handleDecision('returned')}
            >
              {t.return}
            </Button>
          ) : null}
          {canDecide ? (
            <>
              <Button
                mode="contained"
                buttonColor={palette.warning}
                textColor={palette.primaryContrast}
                loading={submitting}
                disabled={submitting}
                onPress={() => handleDecision('on hold')}
              >
                {t.hold}
              </Button>
              <Button
                mode="contained"
                buttonColor={palette.success}
                textColor={palette.primaryContrast}
                loading={submitting}
                disabled={submitting}
                onPress={() => handleDecision('approved')}
              >
                {t.approve}
              </Button>
            </>
          ) : null}
        </>
      }
    >
      {decisionLevel && !canDecide ? (
        <View style={[styles.alert, { borderColor: palette.warning }]}>
          <Text style={{ color: palette.textPrimary }}>
            {format(t.onlyRoleCanApprove, { role: pendingRoleName })}
          </Text>
        </View>
      ) : null}
      {!approval && !pendingLevel ? (
        <View style={[styles.alert, { borderColor: palette.info }]}>
          <Text style={{ color: palette.textPrimary }}>{t.notOpenForDecision}</Text>
        </View>
      ) : null}

      <View>
        <DateTimeInput
          label={t.approvalDateTime}
          value={approvalDate || null}
          onChange={(value) => setApprovalDate(value ?? '')}
        />
      </View>
      <View>
        <LineTextField
          label={t.remarks}
          value={remarks}
          multiline
          error={remarksError}
          onChange={(text) => {
            setRemarksError('');
            setRemarks(text);
          }}
        />
      </View>
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  alert: { borderWidth: 1, borderRadius: 10, padding: 12 },
});
