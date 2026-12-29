// Port of live-repo sms/Sms.tsx (route /sms): its page gate (the SMS subscription and SMS_READ
// or SMS_SEND). The SMS page itself is SmsContent.

import React from 'react';
import { useAuth } from '../../auth/AuthProvider';
import AccessNotice from '../../components/common/AccessNotice';
import { MODULES } from '../../constants/modules';
import { PERMISSIONS } from '../../constants/permissions';
import { dictionary } from '../../i18n';
import SmsContent from './SmsContent';

export function Sms() {
  const { organizationHasSubscribed, checkOrganizationPermission } = useAuth();

  // WEB-QUIRK: without the SMS subscription web shows the "unauthorized" notice, not the
  // "unsubscribed" one; kept.
  if (
    !organizationHasSubscribed(MODULES.SMS) ||
    !checkOrganizationPermission([PERMISSIONS.SMS_READ, PERMISSIONS.SMS_SEND])
  ) {
    return <AccessNotice kind="unauthorized" strings={dictionary.posExtra.masters.access} />;
  }

  return <SmsContent />;
}
