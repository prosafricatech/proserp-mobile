// Port of live-repo projectManagement/projects/profile/claims/ProjectClaimsActionTail.tsx: the add
// button (ProjectClaims:Create) that opens the claim form.
import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import type { DeliverableGroup } from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary } from '../../../../../i18n';
import ProjectClaimsForm from './form/ProjectClaimsForm';

const tips = dictionary.tooltips;

type Props = {
  projectId: number;
  deliverableGroups: DeliverableGroup[];
  onNotice: (message: string, isError?: boolean) => void;
};

export default function ProjectClaimsActionTail({ projectId, deliverableGroups, onNotice }: Props) {
  const { checkOrganizationPermission } = useAuth();
  const [openDialog, setOpenDialog] = useState(false);

  if (!checkOrganizationPermission(PERMISSIONS.PROJECT_CLAIMS_CREATE)) {
    return null;
  }

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={tips.addPaymentClaim}
        onPress={() => setOpenDialog(true)}
      />
      {openDialog ? (
        <ProjectClaimsForm
          projectId={projectId}
          deliverableGroups={deliverableGroups}
          onClose={() => setOpenDialog(false)}
          onNotice={onNotice}
        />
      ) : null}
    </>
  );
}
