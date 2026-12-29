// Port of live-repo projectManagement/projectCategories/ProjectCategoryActionTail.tsx: the New
// Project Category button (PROJECT_CATEGORIES_CREATE), which opens ProjectCategoryForm.
import React, { useState } from 'react';
import { IconButton } from 'react-native-paper';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import ProjectCategoryForm from './ProjectCategoryForm';

type Props = {
  onNotice: (message: string) => void;
};

export default function ProjectCategoryActionTail({ onNotice }: Props) {
  const { checkOrganizationPermission } = useAuth();
  const [formOpen, setFormOpen] = useState(false);

  if (!checkOrganizationPermission(PERMISSIONS.PROJECT_CATEGORIES_CREATE)) return null;

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.tooltips.newProjectCategory}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? (
        <ProjectCategoryForm onClose={() => setFormOpen(false)} onNotice={onNotice} />
      ) : null}
    </>
  );
}
