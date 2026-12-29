import React from 'react';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import { MODULES } from '../../../constants/modules';
import { dictionary } from '../../../i18n';

const t = dictionary.procurementExtra.products.access;

type Props = {
  // Any-of permission list, like web checkOrganizationPermission([...]).
  permissions: string[];
  children: React.ReactNode;
};

// The page gates of live-repo Products.tsx and ProductCategories.tsx: the Procurement & Supply
// subscription (web UnsubscribedAccess), then the page permissions (web UnauthorizedAccess).
export default function ProductsAccessGate({ permissions, children }: Props) {
  const { organizationHasSubscribed, checkOrganizationPermission } = useAuth();

  if (!organizationHasSubscribed(MODULES.PROCUREMENT_AND_SUPPLY)) {
    return (
      <AccessNotice kind="unsubscribed" strings={t} modules={MODULES.PROCUREMENT_AND_SUPPLY} />
    );
  }

  if (!checkOrganizationPermission(permissions)) {
    return <AccessNotice kind="unauthorized" strings={t} />;
  }

  return <>{children}</>;
}
