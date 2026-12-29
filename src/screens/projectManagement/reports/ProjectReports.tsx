import type { DrawerScreenProps } from '@react-navigation/drawer';
import React from 'react';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import ProjectReportsContent from './ProjectReportsContent';

const t = dictionary.projectManagement.core.projects;

type Props = DrawerScreenProps<DrawerParamList, 'ProjectReports'>;

// Port of live-repo projectManagement/reports/ProjectReports.tsx: its page gates. The report
// tiles are ProjectReportsContent; route.params.report (web ?report=<key>) opens one directly.
export function ProjectReports({ route }: Props) {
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

  if (!checkOrganizationPermission(PERMISSIONS.PROJECTS_REPORTS)) {
    return <AccessNotice kind="unauthorized" strings={dictionary.procurementExtra.stores.access} />;
  }

  return <ProjectReportsContent report={route.params?.report} />;
}
