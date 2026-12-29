// Port of the resource history Dialog of live-repo audits/AuditTrailPage.tsx with its query
// (['audits-history', resource, id]): every entry of one record, each in an outlined card shown
// by AuditEntryViewer. Full screen on the phone; web's title chip (the resource) sits under the
// app bar. The caller mounts it while open.

import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { auditTrailApi } from '../../api/modules/auditTrail/services';
import { useAuth } from '../../auth/AuthProvider';
import FullScreenDialog from '../../components/common/FullScreenDialog';
import { EmptyState, ErrorState } from '../../components/common/ScreenState';
import { dictionary, format } from '../../i18n';
import { useAppTheme } from '../../theme/ThemeProvider';
import { isUnavailableOffline } from '../bioProduction/shared/bioReferenceQueries';
import AuditChip from './AuditChip';
import AuditEntryViewer from './AuditEntryViewer';
import type { AuditHistoryTarget } from './auditHelpers';
import { auditKeys } from './auditQueries';

const t = dictionary.admin.auditTrail;

export type AuditHistoryDialogProps = {
  target: AuditHistoryTarget;
  onClose: () => void;
};

export default function AuditHistoryDialog({ target, onClose }: AuditHistoryDialogProps) {
  const { authOrganization } = useAuth();
  const { palette } = useAppTheme();
  const organizationId = authOrganization?.organization.id;

  // ---- Query: the record's history ----
  const historyQuery = useQuery({
    queryKey: auditKeys.history(organizationId, target.resource, target.id),
    queryFn: () => auditTrailApi.history(target.resource, target.id),
  });

  // Web reads the entries from `data` only.
  const entries = historyQuery.data?.data ?? [];
  const loading = historyQuery.isFetching && !historyQuery.data;
  // Deviation: web shows "No history found" when the request fails; mobile shows the error and
  // Retry.
  const failed = historyQuery.isError && !historyQuery.data && !historyQuery.isFetching;

  return (
    <FullScreenDialog
      title={format(t.history.title, { resource: target.resource, id: target.id })}
      closeLabel={dictionary.tooltips.close}
      onDismiss={onClose}
      loading={loading}
      header={
        <View
          style={[
            styles.header,
            { backgroundColor: palette.paper, borderBottomColor: palette.divider },
          ]}
        >
          <AuditChip label={target.resource} tone="primary" variant="outlined" />
        </View>
      }
    >
      {isUnavailableOffline(historyQuery) ? (
        <EmptyState message={dictionary.offline.notAvailableOffline} />
      ) : failed ? (
        <ErrorState error={historyQuery.error} onRetry={() => void historyQuery.refetch()} />
      ) : entries.length > 0 ? (
        entries.map((entry, index) => (
          <View
            key={index}
            style={[styles.entry, { backgroundColor: palette.paper, borderColor: palette.divider }]}
          >
            <AuditEntryViewer data={entry} />
          </View>
        ))
      ) : (
        <Text style={[styles.empty, { color: palette.textSecondary }]}>{t.history.empty}</Text>
      )}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1 },
  entry: { borderWidth: 1, borderRadius: 4, padding: 16 },
  empty: { textAlign: 'center', paddingVertical: 32 },
});
