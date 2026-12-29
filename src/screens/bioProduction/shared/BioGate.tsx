// Port of live-repo bioProduction/BioGate.tsx: shows its page only to someone who holds at least
// one of the permissions; anyone else gets the usual "no permission" notice. Like web it checks
// permissions only: the Bio Farming subscription is checked by the menu (menuPermissions.ts).
// Web renders nothing until mounted (an SSR hydration guard); mobile has no SSR.

import React from 'react';
import { useAuth } from '../../../auth/AuthProvider';
import AccessNotice from '../../../components/common/AccessNotice';
import { dictionary } from '../../../i18n';

type Props = {
  anyOf: readonly string[];
  children: React.ReactNode;
};

export default function BioGate({ anyOf, children }: Props) {
  const { checkOrganizationPermission } = useAuth();

  if (!checkOrganizationPermission([...anyOf]))
    return <AccessNotice kind="unauthorized" strings={dictionary.procurementExtra.stores.access} />;

  return <>{children}</>;
}
