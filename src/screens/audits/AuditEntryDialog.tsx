// Port of live-repo audits/AuditEntryDialog.tsx with AuditTrailPage's entry query
// (['audits-one', id, scope]): one entry, full screen as web shows it below sm. An auth trail
// entry lives in the core schema, so it is read with core=1; the scope is the tab the entry was
// opened from, kept with the id (web), so switching tabs does not change where an open entry is
// read. The caller mounts it while open.

import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { auditTrailApi } from '../../api/modules/auditTrail/services';
import { useAuth } from '../../auth/AuthProvider';
import FullScreenDialog from '../../components/common/FullScreenDialog';
import { EmptyState, ErrorState } from '../../components/common/ScreenState';
import { dictionary } from '../../i18n';
import { isUnavailableOffline } from '../bioProduction/shared/bioReferenceQueries';
import AuditEntryViewer from './AuditEntryViewer';
import { auditKeys, type AuditTab } from './auditQueries';

const t = dictionary.admin.auditTrail;

export type AuditEntryDialogProps = {
  id: string;
  scope: AuditTab;
  onClose: () => void;
};

export default function AuditEntryDialog({ id, scope, onClose }: AuditEntryDialogProps) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  // ---- Query: the entry ----
  const entryQuery = useQuery({
    queryKey: auditKeys.entry(organizationId, id, scope),
    queryFn: () => auditTrailApi.entry(id, { core: scope === 'auth' }),
  });

  const entry = entryQuery.data;
  const loading = entryQuery.isFetching && !entry;
  // Deviation: web shows an empty dialog when the request fails; mobile shows the error and Retry.
  const failed = entryQuery.isError && !entry && !entryQuery.isFetching;

  return (
    <FullScreenDialog
      title={t.entry.title}
      closeLabel={dictionary.tooltips.close}
      onDismiss={onClose}
      loading={loading}
    >
      {isUnavailableOffline(entryQuery) ? (
        <EmptyState message={dictionary.offline.notAvailableOffline} />
      ) : failed ? (
        <ErrorState error={entryQuery.error} onRetry={() => void entryQuery.refetch()} />
      ) : (
        <AuditEntryViewer data={entry} />
      )}
    </FullScreenDialog>
  );
}
