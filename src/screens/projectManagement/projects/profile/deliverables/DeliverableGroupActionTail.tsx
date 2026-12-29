// Port of live-repo projectManagement/projects/profile/deliverables/DeliverableGroupActionTail.jsx:
// the "New Deliverable Group" button (Projects:Edit) and its form. Rendered in the tab (screen
// tree), so it reads the project here and hands it to the form.

import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import type { DeliverableGroup } from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary } from '../../../../../i18n';
import { useProjectProfile } from '../ProjectProfileProvider';
import DeliverableGroupForm from './DeliverableGroupForm';

const tips = dictionary.tooltips;

type Props = {
  // The group a new sub-group goes into (web group); none on the tab's toolbar (top level).
  parentGroup?: DeliverableGroup | null;
  onNotice: (message: string) => void;
};

export default function DeliverableGroupActionTail({ parentGroup = null, onNotice }: Props) {
  const { checkOrganizationPermission } = useAuth();
  const { project, deliverableGroups } = useProjectProfile();
  const [openDialog, setOpenDialog] = useState(false);

  if (!checkOrganizationPermission(PERMISSIONS.PROJECTS_EDIT)) {
    return null;
  }

  return (
    <>
      <IconButton
        icon="playlist-plus"
        mode="outlined"
        accessibilityLabel={tips.newDeliverableGroup}
        onPress={() => setOpenDialog(true)}
      />
      {openDialog ? (
        <DeliverableGroupForm
          project={project}
          deliverableGroups={deliverableGroups}
          parentGroup={parentGroup}
          onClose={() => setOpenDialog(false)}
          onNotice={onNotice}
        />
      ) : null}
    </>
  );
}
