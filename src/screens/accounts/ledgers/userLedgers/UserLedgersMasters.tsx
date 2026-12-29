import React from 'react';
import { useAuth } from '../../../../auth/AuthProvider';
import AccessNotice from '../../../../components/common/AccessNotice';
import { MODULES } from '../../../../constants/modules';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import UserLedgerLinksList from './UserLedgerLinksList';

// Port of live-repo accounts/ledgers/userLedgers/UserLedgersMasters.tsx (route
// /accounts/user-ledgers): the Accounts & Finance subscription and AccountsMasters Read or Edit
// gates, then the user-ledger links. The "Ledger Payments" tab is commented out on web.
export function UserLedgersMasters() {
  const { organizationHasSubscribed, checkOrganizationPermission } = useAuth();

  if (!organizationHasSubscribed(MODULES.ACCOUNTS_AND_FINANCE)) {
    return (
      <AccessNotice
        kind="unsubscribed"
        strings={dictionary.posExtra.masters.access}
        modules={MODULES.ACCOUNTS_AND_FINANCE}
      />
    );
  }
  if (
    !checkOrganizationPermission([
      PERMISSIONS.ACCOUNTS_MASTERS_READ,
      PERMISSIONS.ACCOUNTS_MASTERS_EDIT,
    ])
  ) {
    return <AccessNotice kind="unauthorized" strings={dictionary.posExtra.masters.access} />;
  }

  return <UserLedgerLinksList />;
}
