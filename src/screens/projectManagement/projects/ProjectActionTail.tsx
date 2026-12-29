// Port of live-repo projectManagement/projects/ProjectActionTail.tsx: the New Project button
// (PROJECTS_CREATE), which opens ProjectForm.
import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import ProjectForm from './ProjectForm';

type Props = {
  onNotice: (message: string) => void;
};

export default function ProjectActionTail({ onNotice }: Props) {
  const { checkOrganizationPermission } = useAuth();
  const [formOpen, setFormOpen] = useState(false);

  if (!checkOrganizationPermission(PERMISSIONS.PROJECTS_CREATE)) return null;

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.newProject}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? <ProjectForm onClose={() => setFormOpen(false)} onNotice={onNotice} /> : null}
    </>
  );
}
