import React from 'react';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import ProjectsContent from './ProjectsContent';

const t = dictionary.projectManagement.core.projects;

// Port of live-repo projectManagement/projects/Projects.tsx: its page gates. The list itself is
// ProjectsContent.
export function Projects() {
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

  // WEB-QUIRK: the page gate leaves out PROJECTS_DELETE (the menu entry includes it), so a
  // delete-only user sees the menu entry but not the page.
  if (
    !checkOrganizationPermission([
      PERMISSIONS.PROJECTS_CREATE,
      PERMISSIONS.PROJECTS_READ,
      PERMISSIONS.PROJECTS_EDIT,
    ])
  ) {
    return <AccessNotice kind="unauthorized" strings={dictionary.procurementExtra.stores.access} />;
  }

  return <ProjectsContent />;
}
