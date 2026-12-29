import React from 'react';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import { MODULES } from '../../../constants/modules';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import EmployeeOrgChartTree from './EmployeeOrgChartTree';

const t = dictionary.hr.orgChart;
// The org chart notices have no dashboard button (no goToDashboard string).
const access = { unsubscribed: t.unsubscribed, unauthorized: t.unauthorized };

// Port of live-repo orgChart/EmployeeOrgChart.tsx (web route /humanResources/orgChart).
export function EmployeeOrgChart() {
  const { authOrganization, checkOrganizationPermission, organizationHasSubscribed } = useAuth();
  const organizationName = authOrganization?.organization?.name;
  const title = organizationName
    ? t.titleWithOrganization.replace('{name}', organizationName)
    : t.title;

  if (!organizationHasSubscribed(MODULES.HUMAN_RESOURCES)) {
    // Web UnsubscribedAccess modules={'Human Resources'}.
    return (
      <AccessNotice
        kind="unsubscribed"
        strings={access}
        modules={MODULES.HUMAN_RESOURCES}
        iconSize={96}
      />
    );
  }

  if (!checkOrganizationPermission([PERMISSIONS.EMPLOYEES_READ])) {
    return <AccessNotice kind="unauthorized" strings={access} iconSize={96} />;
  }

  return <EmployeeOrgChartTree title={title} />;
}
