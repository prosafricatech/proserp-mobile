// Port of live-repo organizations/accessControlReports/RolesPermissionsReport.tsx: every role of
// the organization with its description and its permissions grouped by category
// (permissionCategory), or "No permissions assigned". Web's table (Role | Category | Permissions)
// becomes one card per role. The PDF button opens RolesPermissionsPdfDocument
// (rolesPermissionsHtml) and records the export, as web's toggle does.

import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { accessControlReportsApi } from '../../../api/modules/accessControlReports/services';
import type { ReportRole } from '../../../api/modules/accessControlReports/types';
import { useAuth } from '../../../auth/AuthProvider';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { dictionary } from '../../../i18n';
import { accessControlKeys, REPORT_QUERY_OPTIONS } from './accessControlQueries';
import { PRINT_SIZE, rolesPermissionsHtml } from './accessControlReportsHtml';
import { categoryLabel, groupPermissionsByCategory } from './permissionCategory';
import {
  Caption,
  CardTitle,
  Muted,
  Pill,
  Pills,
  ReportCard,
  ReportEmpty,
  ReportStatus,
  ReportToolbar,
  usePdfToggle,
} from './ReportParts';

const t = dictionary.admin.accessControlReports;

const NO_ROLES: ReportRole[] = [];

export default function RolesPermissionsReport({ header }: { header: React.ReactElement }) {
  const { authOrganization, authUser } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;

  // ===== Report =====
  const reportQuery = useQuery({
    queryKey: accessControlKeys.rolesPermissions(organizationId),
    queryFn: () => accessControlReportsApi.rolesPermissions(),
    enabled: organizationId != null,
    ...REPORT_QUERY_OPTIONS,
  });
  const roles = reportQuery.data ?? NO_ROLES;

  // ===== PDF =====
  const pdf = usePdfToggle(accessControlReportsApi.markRolesPermissionsPdfExported);

  return (
    <>
      <FlatList
        data={reportQuery.isFetching ? NO_ROLES : roles}
        keyExtractor={(role) => String(role.id)}
        renderItem={({ item }) => <RoleCard role={item} />}
        ListHeaderComponent={
          <View style={styles.header}>
            {header}
            <ReportToolbar onPdf={pdf.open} />
            <ReportStatus query={reportQuery} />
          </View>
        }
        ListEmptyComponent={<ReportEmpty query={reportQuery} />}
        contentContainerStyle={styles.content}
      />

      {pdf.visible && organization ? (
        <DocumentViewer
          title={t.tabs.rolesPermissions}
          fileName={t.fileNames.rolesPermissions}
          // Web shows the PDF once the report has loaded.
          html={
            reportQuery.isFetching
              ? null
              : rolesPermissionsHtml({
                  roles,
                  organization,
                  userName: authUser?.user?.name,
                  printedOn: pdf.printedOn,
                })
          }
          printSize={PRINT_SIZE}
          onDismiss={pdf.close}
        />
      ) : null}
    </>
  );
}

/** One role: its name and description, then its permissions by category. */
function RoleCard({ role }: { role: ReportRole }) {
  const grouped = groupPermissionsByCategory(role.permissions || []);

  return (
    <ReportCard>
      <CardTitle>{role.name}</CardTitle>
      {role.description ? <Muted small>{role.description}</Muted> : null}

      {grouped.length === 0 ? (
        <Muted>{t.rolesPermissions.noPermissions}</Muted>
      ) : (
        grouped.map((group) => (
          <View key={group.category} style={styles.group}>
            <Caption uppercase>{categoryLabel(group.category)}</Caption>
            <Pills>
              {group.permissions.map((permission) => (
                <Pill key={permission.id} label={permission.name} />
              ))}
            </Pills>
          </View>
        ))
      )}
    </ReportCard>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  header: { gap: 12 },
  group: { gap: 4 },
});
