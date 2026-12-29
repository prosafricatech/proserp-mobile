// Port of live-repo filesShelf/FilesShelf.tsx (route /filesShelf): its page gate (an
// organization with at least one active subscription). The shelf itself is FilesShelfContent.

import React from 'react';
import { useAuth } from '../../auth/AuthProvider';
import AccessNotice from '../../components/common/AccessNotice';
import { dictionary } from '../../i18n';
import FilesShelfContent from './FilesShelfContent';

export function FilesShelf() {
  const { authOrganization } = useAuth();

  if (!authOrganization?.organization?.active_subscriptions?.length) {
    // Web's notice names no module here, so it reads "... subscribed to this module".
    return (
      <AccessNotice
        kind="unsubscribed"
        strings={dictionary.posExtra.masters.access}
        modules={dictionary.admin.common.thisModule}
      />
    );
  }

  return <FilesShelfContent />;
}
