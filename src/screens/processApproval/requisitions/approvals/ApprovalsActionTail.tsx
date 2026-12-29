import React, { useState } from 'react';
import { Button } from 'react-native-paper';
import type { Requisition } from '../../../../api/modules/processApproval/requisitions/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { dictionary } from '../../../../i18n';
import ApprovalForm from './ApprovalForm';

type Props = { requisition: Requisition; onNotice: (message: string) => void };

// Port of live-repo ApprovalsActionTail.tsx: the first approval, for the next level's role,
// never on a suspended draft. The details screen already holds GET /requisitions/{id}.
export default function ApprovalsActionTail({ requisition, onNotice }: Props) {
  const { hasOrganizationRole } = useAuth();
  const [open, setOpen] = useState(false);

  const canApprove =
    hasOrganizationRole(requisition.next_approval_level?.role?.name ?? '') &&
    requisition.status?.toLowerCase() !== 'suspended';
  if (!canApprove) return null;

  return (
    <>
      <Button
        compact
        mode="contained"
        icon="clipboard-check-outline"
        accessibilityHint={dictionary.processApproval.form.approval.titleApprove}
        onPress={() => setOpen(true)}
      >
        {dictionary.processApproval.form.approval.approve}
      </Button>
      {open ? (
        <ApprovalForm
          requisition={requisition}
          onDismiss={() => setOpen(false)}
          onNotice={onNotice}
        />
      ) : null}
    </>
  );
}
