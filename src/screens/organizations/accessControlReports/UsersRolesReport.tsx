// Port of live-repo organizations/accessControlReports/UsersRolesReport.tsx: every member of the
// organization with their roles, or "No roles assigned". "Show contact details" (on by default)
// adds each user's email and phone, on screen and in the PDF. Web's table (Name | Email | Phone |
// Roles) becomes one card per user. The PDF button opens UsersRolesPdfDocument (usersRolesHtml)
// and records the export, as web's toggle does; the switch stays at hand above the PDF, as on web.

import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Switch, Text } from 'react-native-paper';
import { accessControlReportsApi } from '../../../api/modules/accessControlReports/services';
import type { ReportUser } from '../../../api/modules/accessControlReports/types';
import { useAuth } from '../../../auth/AuthProvider';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { accessControlKeys, REPORT_QUERY_OPTIONS } from './accessControlQueries';
import { PRINT_SIZE, usersRolesHtml } from './accessControlReportsHtml';
import {
  Caption,
  CardTitle,
  Field,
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

const NO_USERS: ReportUser[] = [];

export default function UsersRolesReport({ header }: { header: React.ReactElement }) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;

  // ===== Report =====
  const reportQuery = useQuery({
    queryKey: accessControlKeys.usersRoles(organizationId),
    queryFn: () => accessControlReportsApi.usersRoles(),
    enabled: organizationId != null,
    ...REPORT_QUERY_OPTIONS,
  });
  const users = reportQuery.data ?? NO_USERS;

  // ===== Display =====
  // Only hides the email and phone columns; nothing is fetched again.
  const [showContacts, setShowContacts] = useState(true);

  // ===== PDF =====
  const pdf = usePdfToggle(accessControlReportsApi.markUsersRolesPdfExported);

  const contactsSwitch = (
    <View style={styles.switchRow}>
      <Switch
        value={showContacts}
        onValueChange={setShowContacts}
        accessibilityLabel={t.usersRoles.showContacts}
      />
      <Text style={[styles.switchLabel, { color: palette.textPrimary }]}>
        {t.usersRoles.showContacts}
      </Text>
    </View>
  );

  return (
    <>
      <FlatList
        data={reportQuery.isFetching ? NO_USERS : users}
        keyExtractor={(user) => String(user.id)}
        renderItem={({ item }) => <UserCard user={item} showContacts={showContacts} />}
        ListHeaderComponent={
          <View style={styles.header}>
            {header}
            <ReportToolbar onPdf={pdf.open}>{contactsSwitch}</ReportToolbar>
            <ReportStatus query={reportQuery} />
          </View>
        }
        ListEmptyComponent={<ReportEmpty query={reportQuery} />}
        contentContainerStyle={styles.content}
      />

      {pdf.visible && organization ? (
        <DocumentViewer
          title={t.tabs.usersRoles}
          fileName={t.fileNames.usersRoles}
          // Web shows the PDF once the report has loaded.
          html={
            reportQuery.isFetching
              ? null
              : usersRolesHtml({
                  users,
                  showContacts,
                  organization,
                  userName: authUser?.user?.name,
                  printedOn: pdf.printedOn,
                })
          }
          printSize={PRINT_SIZE}
          onDismiss={pdf.close}
          toolbar={
            <View style={[styles.viewerToolbar, { borderColor: palette.divider }]}>
              {contactsSwitch}
            </View>
          }
        />
      ) : null}
    </>
  );
}

/** One user: the name, the email and phone while contacts are shown, then the roles. */
function UserCard({ user, showContacts }: { user: ReportUser; showContacts: boolean }) {
  return (
    <ReportCard>
      <CardTitle>{user.name}</CardTitle>
      {showContacts ? (
        <>
          <Field label={t.usersRoles.email} value={user.email} />
          <Field label={t.usersRoles.phone} value={user.phone} />
        </>
      ) : null}

      <Caption>{t.usersRoles.roles}</Caption>
      {user.organization_roles?.length ? (
        <Pills>
          {user.organization_roles.map((role) => (
            <Pill key={role.id} label={role.name} />
          ))}
        </Pills>
      ) : (
        <Muted>{t.usersRoles.noRoles}</Muted>
      )}
    </ReportCard>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  header: { gap: 12 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  switchLabel: { flex: 1 },
  viewerToolbar: { paddingHorizontal: 12, borderBottomWidth: 1 },
});
