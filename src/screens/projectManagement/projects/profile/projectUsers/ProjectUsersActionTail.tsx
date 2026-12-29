// Port of live-repo projectManagement/projects/profile/projectUsers/ProjectUsersActionTail.jsx:
// the Attach Users button, which opens ProjectUsersForm. Web gates nothing here; the tab itself
// shows only to the Administrator role or PROJECTS_MANAGE_TEAM.
import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import { dictionary } from '../../../../../i18n';
import ProjectUsersForm from './ProjectUsersForm';

type Props = {
  projectId: number;
  costCenterId?: number;
  onNotice: (message: string) => void;
};

export default function ProjectUsersActionTail({ projectId, costCenterId, onNotice }: Props) {
  const [formOpen, setFormOpen] = useState(false);

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.attachUsers}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? (
        <ProjectUsersForm
          projectId={projectId}
          costCenterId={costCenterId}
          onClose={() => setFormOpen(false)}
          onNotice={onNotice}
        />
      ) : null}
    </>
  );
}
