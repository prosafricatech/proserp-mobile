import React from 'react';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import ProjectCategoriesContent from './ProjectCategoriesContent';

const t = dictionary.projectManagement.core.projects;

// Port of live-repo projectManagement/projectCategories/ProjectCategories.tsx: its page gates.
// The list itself is ProjectCategoriesContent.
export function ProjectCategories() {
  const { checkOrganizationPermission, organizationHasSubscribed } = useAuth();

  if (!organizationHasSubscribed(MODULES.PROJECT_MANAGEMENT)) {
    return (
      <AccessNotice
        kind="unsubscribed"
        strings={dictionary.procurementExtra.stores.access}
        modules={t.moduleName}
      />
    );
  }

  // WEB-QUIRK: the page gate leaves out PROJECT_CATEGORIES_DELETE (the menu entry includes it).
  if (
    !checkOrganizationPermission([
      PERMISSIONS.PROJECT_CATEGORIES_CREATE,
      PERMISSIONS.PROJECT_CATEGORIES_READ,
      PERMISSIONS.PROJECT_CATEGORIES_EDIT,
    ])
  ) {
    return <AccessNotice kind="unauthorized" strings={dictionary.procurementExtra.stores.access} />;
  }

  return <ProjectCategoriesContent />;
}
