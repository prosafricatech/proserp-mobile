import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import { claimsApi } from '../../../../../api/modules/projectManagement/claims/services';
import type {
  ApprovalPayload,
  Claim,
  DocumentApproval,
} from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import DateTimeInput from '../../../../../components/form/DateTimeInput';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../projectQueries';
import { getLatestCurrentApproval } from '../../../shared/currentApprovalCycle';
import ClaimAlert from './ClaimAlert';
import {
  getNextPendingProjectClaimApprovalLevel,
  type ProjectClaimApprovalDecision,
} from './claimApprovalRules';

const c = dictionary.projectManagement.claims;
const a = c.approval;

type Props = {
  claim: Claim;
  // The signed-in user's own latest decision, to change it; none to record a new decision.
  approval?: DocumentApproval;
  onClose: () => void;
  onNotice: (message: string, isError?: boolean) => void;
};

// Port of live-repo projectManagement/projects/profile/claims/ProjectClaimApprovalDialog.tsx:
// record a decision on a claim (Approve / Hold at the pending level, Return to the requester) or
// change one's own latest decision. Mounted only while open, so every opening starts with now
// and the decision's remarks (web resets both when it opens).
export default function ProjectClaimApprovalDialog({ claim, approval, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const { authOrganization, hasOrganizationRole } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const [remarks, setRemarks] = useState(approval?.remarks || '');
  const [remarksError, setRemarksError] = useState('');
  const [approvalDate, setApprovalDate] = useState<string | null>(() => new Date().toISOString());
  const [errorMessage, setErrorMessage] = useState('');

  // Approve / Hold are a signature at the pending level, so only a holder of that level's role
  // may record them; anyone who can open the dialog can still Return. A changed decision acts at
  // the level it was made at.
  const pendingLevel = getNextPendingProjectClaimApprovalLevel(claim);
  const decisionLevel = approval
    ? claim.approval_chain?.levels?.find(
        (level) => Number(level.id) === Number(approval.approval_chain_level_id)
      )
    : pendingLevel;
  const pendingRoleName = decisionLevel?.role?.name || '';
  const canDecide = !!decisionLevel && (!pendingRoleName || hasOrganizationRole(pendingRoleName));
  const latestApproval = getLatestCurrentApproval(claim.approvals);

  // ---------- Decision mutation ----------
  const decision = useMutation({
    mutationFn: (payload: ApprovalPayload) =>
      approval
        ? claimsApi.updateApproval(Number(approval.id), payload)
        : claimsApi.addApproval(payload),
    onSuccess: (data) => {
      // Web invalidates the claim's details and the claim lists, all under this key.
      void queryClient.invalidateQueries({ queryKey: projectKeys.claims.all(organizationId) });
      onNotice(data?.message || a.recorded);
      onClose();
    },
    onError: (error) => setErrorMessage(getErrorMessage(error, c.common.somethingWentWrong)),
  });

  const handleDecision = (status: ProjectClaimApprovalDecision) => {
    if (status !== 'returned' && !canDecide) return;
    // A return is not a change to a decision: it is the requester's to act on.
    if (approval && status === 'returned') return;

    if (status !== 'approved' && !remarks.trim()) {
      setRemarksError(a.remarksRequired);
      return;
    }
    setRemarksError('');

    if (approval) {
      decision.mutate({
        status,
        remarks: remarks.trim() || undefined,
        approval_date: approvalDate || undefined,
      });
      return;
    }

    // A return can come at any point of the chain (mid-review, on hold, after the final
    // approval), where there may be no next level: it then goes on the level of the latest
    // decision, or the chain's first level.
    const chainLevelId =
      status === 'returned'
        ? Number(
            pendingLevel?.id ||
              latestApproval?.approval_chain_level_id ||
              claim.approval_chain?.levels?.[0]?.id
          )
        : Number(pendingLevel?.id);

    if (!chainLevelId) {
      setErrorMessage(a.levelNotFound);
      return;
    }

    decision.mutate({
      claim_id: claim.id,
      chain_level_id: chainLevelId,
      status,
      remarks,
      approval_date: approvalDate || undefined,
    });
  };

  // ---------- Render ----------
  return (
    <FullScreenDialog
      title={approval ? a.changeMyDecision : a.claimApproval}
      closeLabel={c.common.cancel}
      onDismiss={onClose}
      dismissable={!decision.isPending}
      notice={errorMessage}
      onNoticeDismiss={() => setErrorMessage('')}
      footer={
        <>
          <Button onPress={onClose} disabled={decision.isPending}>
            {c.common.cancel}
          </Button>
          {!approval ? (
            <Button
              mode="contained"
              buttonColor={palette.info}
              loading={decision.isPending}
              disabled={decision.isPending}
              onPress={() => handleDecision('returned')}
            >
              {a.return}
            </Button>
          ) : null}
          {canDecide ? (
            <Button
              mode="contained"
              buttonColor={palette.warning}
              loading={decision.isPending}
              disabled={decision.isPending}
              onPress={() => handleDecision('on hold')}
            >
              {a.hold}
            </Button>
          ) : null}
          {canDecide ? (
            <Button
              mode="contained"
              buttonColor={palette.success}
              loading={decision.isPending}
              disabled={decision.isPending}
              onPress={() => handleDecision('approved')}
            >
              {a.approve}
            </Button>
          ) : null}
        </>
      }
    >
      {decisionLevel && !canDecide ? (
        <ClaimAlert
          severity="warning"
          message={format(a.onlyRoleCanApprove, { role: pendingRoleName })}
        />
      ) : null}
      {!approval && !pendingLevel ? <ClaimAlert severity="info" message={a.notOpen} /> : null}

      <DateTimeInput label={a.dateTime} value={approvalDate} onChange={setApprovalDate} />

      <View>
        <Text style={[styles.label, { color: palette.textSecondary }]}>{a.remarks}</Text>
        <TextInput
          mode="outlined"
          multiline
          numberOfLines={2}
          value={remarks}
          error={!!remarksError}
          accessibilityLabel={a.remarks}
          outlineStyle={styles.outline}
          outlineColor={palette.divider}
          activeOutlineColor={palette.primary}
          textColor={palette.textPrimary}
          style={{ backgroundColor: palette.paper }}
          onChangeText={(text) => {
            setRemarksError('');
            setRemarks(text);
          }}
        />
        <HelperText type="error" visible={!!remarksError}>
          {remarksError}
        </HelperText>
      </View>
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semiBold, fontSize: 13, marginBottom: 6 },
  outline: { borderRadius: 10 },
});
