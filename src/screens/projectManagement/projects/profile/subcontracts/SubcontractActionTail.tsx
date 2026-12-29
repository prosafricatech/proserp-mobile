// Port of live-repo projectManagement/projects/profile/subcontracts/SubcontractActionTail.jsx:
// the add button (ProjectSubcontracts:Create) that opens the subcontract form.
import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import type { Project } from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary } from '../../../../../i18n';
import SubcontractForm from './SubcontractForm';

const tips = dictionary.tooltips;

type Props = {
  project: Project;
  onNotice: (message: string) => void;
};

export default function SubcontractActionTail({ project, onNotice }: Props) {
  const { checkOrganizationPermission } = useAuth();
  const [openDialog, setOpenDialog] = useState(false);

  if (!checkOrganizationPermission(PERMISSIONS.PROJECT_SUBCONTRACTS_CREATE)) {
    return null;
  }

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={tips.addSubcontract}
        onPress={() => setOpenDialog(true)}
      />
      {openDialog ? (
        <SubcontractForm
          project={project}
          onClose={() => setOpenDialog(false)}
          onNotice={onNotice}
        />
      ) : null}
    </>
  );
}
