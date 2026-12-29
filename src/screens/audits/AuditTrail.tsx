// Port of live-repo audits/AuditTrailPage.tsx (route /audit-trail): its page gate
// (AUDIT_READ). The audit trail itself is AuditTrailContent.

import React from 'react';
import { useAuth } from '../../auth/AuthProvider';
import AccessNotice from '../../components/common/AccessNotice';
import { PERMISSIONS } from '../../constants/permissions';
import { dictionary } from '../../i18n';
import AuditTrailContent from './AuditTrailContent';

export function AuditTrail() {
  const { checkOrganizationPermission } = useAuth();

  if (!checkOrganizationPermission(PERMISSIONS.AUDIT_READ)) {
    return <AccessNotice kind="unauthorized" strings={dictionary.posExtra.masters.access} />;
  }

  return <AuditTrailContent />;
}
