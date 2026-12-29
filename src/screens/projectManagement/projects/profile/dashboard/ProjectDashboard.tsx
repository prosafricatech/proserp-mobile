// Port of live-repo projectManagement/projects/profile/dashboard/ProjectDashboard.jsx: the
// project profile's Dashboard tab. The Edit button (PROJECTS_EDIT), then the cards: progress,
// revenue (only with a client), budgets (Committed opens the commitments), creditors / debtors
// and inventory value (each total opens its summary document).
// Reads useProjectProfile() here in the screen tree; the dialogs render in Portals, so they get
// the project as a prop (see the Portal rule in ProjectProfileProvider.tsx).
import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import { projectsApi } from '../../../../../api/modules/projectManagement/projects/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../../constants/permissions';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import ReportNotice from '../../../../pos/reports/shared/ReportNotice';
import { useCurrencies } from '../../../../masters/currencies/currencyQueries';
import { projectKeys } from '../../../projectQueries';
import ProjectForm from '../../ProjectForm';
import { useProjectProfile } from '../ProjectProfileProvider';
import ProjectCommitmentsDialog from './ProjectCommitmentsDialog';
import ProjectDashboardDocumentDialog, {
  type DashboardDocument,
} from './ProjectDashboardDocumentDialog';
import { ProjectBudgetCard, ProjectRevenueCard } from './ProjectFigureCards';
import ProjectInventoryValueCard from './ProjectInventoryValueCard';
import ProjectLiabilitiesCard from './ProjectLiabilitiesCard';
import ProjectLiabilityDocumentDialog, {
  type LiabilitiesPayload,
} from './ProjectLiabilityDocumentDialog';
import ProjectProgressCard from './ProjectProgressCard';

export type ProjectDashboardProps = Record<string, never>;

export default function ProjectDashboard(_props: ProjectDashboardProps) {
  const { palette } = useAppTheme();
  const { project, projectId } = useProjectProfile();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;

  // Web useCurrencySelect(): the figures are in the organization's base currency.
  const currencies = useCurrencies();
  const currencyCode = currencies.find((currency) => currency.is_base === 1)?.code;
  const hasClient = !!(project.client_id || project.client?.id);

  // ===== Dialogs =====
  const [editing, setEditing] = useState(false);
  const [commitmentsOpen, setCommitmentsOpen] = useState(false);
  const [summaryDocument, setSummaryDocument] = useState<DashboardDocument | null>(null);
  const [liabilitiesPayload, setLiabilitiesPayload] = useState<LiabilitiesPayload | null>(null);
  const [notice, setNotice] = useState('');

  // ===== Figures: one call for the progress, revenue and budget cards =====
  const figuresQuery = useQuery({
    queryKey: projectKeys.projects.dashboardFigures(organizationId, projectId),
    queryFn: () => projectsApi.dashboardFigures(projectId),
  });
  const figures = figuresQuery.data;
  const figuresLoading = figuresQuery.isLoading;

  // Deliberate deviation: web refetches the project each time this tab mounts; mobile does not.
  // The profile has just loaded the project and keeps its tabs mounted, and ProjectForm
  // refreshes it (projects.all) after an edit, where web's reFetchProjectAfterEdit call threw.

  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        {checkOrganizationPermission(PERMISSIONS.PROJECTS_EDIT) ? (
          <View style={styles.editRow}>
            <IconButton
              icon="pencil-outline"
              mode="contained"
              containerColor={palette.primary}
              iconColor={palette.primaryContrast}
              accessibilityLabel={dictionary.tooltips.editProject}
              onPress={() => setEditing(true)}
            />
          </View>
        ) : null}

        {figuresQuery.isError ? (
          // Deliberate deviation: web shows zero figures when the request fails.
          <ReportNotice severity="error" message={getErrorMessage(figuresQuery.error)} />
        ) : null}

        <ProjectProgressCard figures={figures} loading={figuresLoading} />

        {hasClient ? (
          <ProjectRevenueCard
            figures={figures}
            loading={figuresLoading}
            currencyCode={currencyCode}
          />
        ) : null}

        <ProjectBudgetCard
          figures={figures}
          loading={figuresLoading}
          currencyCode={currencyCode}
          onOpenCommitments={() => setCommitmentsOpen(true)}
        />

        <ProjectLiabilitiesCard
          project={project}
          onOpenDocument={(liabilities) =>
            setSummaryDocument({ type: 'liabilities', ...liabilities })
          }
          onOpenLedger={setLiabilitiesPayload}
        />

        <ProjectInventoryValueCard
          project={project}
          onOpenDocument={(inventory) => setSummaryDocument({ type: 'inventory', ...inventory })}
        />
      </ScrollView>

      {/* ===== Dialogs (rendered only while open) ===== */}
      {editing ? (
        <ProjectForm project={project} onClose={() => setEditing(false)} onNotice={setNotice} />
      ) : null}

      {commitmentsOpen ? (
        <ProjectCommitmentsDialog
          projectId={projectId}
          currencyCode={currencyCode}
          onClose={() => setCommitmentsOpen(false)}
        />
      ) : null}

      {summaryDocument ? (
        <ProjectDashboardDocumentDialog
          document={summaryDocument}
          project={project}
          currencyCode={currencyCode}
          onClose={() => setSummaryDocument(null)}
        />
      ) : null}

      {liabilitiesPayload ? (
        <ProjectLiabilityDocumentDialog
          liabilitiesPayload={liabilitiesPayload}
          onClose={() => setLiabilitiesPayload(null)}
        />
      ) : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32, gap: 8 },
  editRow: { flexDirection: 'row', justifyContent: 'flex-end' },
});
