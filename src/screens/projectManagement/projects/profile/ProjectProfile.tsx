import type { DrawerScreenProps } from '@react-navigation/drawer';
import { useIsFetching } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Chip, ProgressBar, Text } from 'react-native-paper';
import { useAuth } from '../../../../auth/AuthProvider';
import { Loading } from '../../../../components/common/ScreenState';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import type { DrawerParamList } from '../../../../navigation/AppDrawer';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { projectKeys } from '../../projectQueries';
import ProjectAttachments from './attachments/ProjectAttachments';
import ProjectBudgets from './budgets/ProjectBudgets';
import ProjectClaims from './claims/ProjectClaims';
import ProjectDashboard from './dashboard/ProjectDashboard';
import DeliverableGroupsList from './deliverables/DeliverableGroupsList';
import {
  ProjectProfileProvider,
  useProjectProfile,
  type ProjectProfileContextValue,
} from './ProjectProfileProvider';
import ProjectUsers from './projectUsers/ProjectUsers';
import ProjectStoresList from './stores/ProjectStoresList';
import Subcontracts from './subcontracts/Subcontracts';
import Updates from './updates/Updates';
import WbsList from './wbs/WbsList';

const t = dictionary.projectManagement.core.profile;

type Props = DrawerScreenProps<DrawerParamList, 'ProjectProfile'>;

type TabKey =
  | 'dashboard'
  | 'deliverables'
  | 'wbs'
  | 'budgets'
  | 'updates'
  | 'subcontracts'
  | 'claims'
  | 'users'
  | 'stores'
  | 'attachments';

// Web tab order.
const TABS: TabKey[] = [
  'dashboard',
  'deliverables',
  'wbs',
  'budgets',
  'updates',
  'subcontracts',
  'claims',
  'users',
  'stores',
  'attachments',
];

// Web keeps the open tab in sessionStorage ('projectProfileActiveTab'), shared by every project
// profile for the browser session; mobile keeps it for the app session. Set only when the user
// picks a tab.
let savedTab: TabKey = 'dashboard';

const saveTab = (tab: TabKey) => {
  savedTab = tab;
};

type ShellLoading = Pick<
  ProjectProfileContextValue,
  'deliverablesLoading' | 'timelineLoading' | 'budgetsLoading'
>;

// Web getIsLoading: these tabs wait for the shell's deliverables and timeline (budgets also for
// the project budgets) and show a loading state meanwhile.
function isTabLoading(tab: TabKey, shell: ShellLoading) {
  switch (tab) {
    case 'deliverables':
    case 'wbs':
    case 'updates':
    case 'subcontracts':
    case 'claims':
      return shell.deliverablesLoading || shell.timelineLoading;
    case 'budgets':
      return shell.budgetsLoading || shell.deliverablesLoading || shell.timelineLoading;
    default:
      return false;
  }
}

function tabContent(tab: TabKey) {
  switch (tab) {
    case 'deliverables':
      return <DeliverableGroupsList />;
    case 'wbs':
      return <WbsList />;
    case 'budgets':
      return <ProjectBudgets />;
    case 'updates':
      return <Updates />;
    case 'subcontracts':
      return <Subcontracts />;
    case 'claims':
      return <ProjectClaims />;
    case 'users':
      return <ProjectUsers />;
    case 'stores':
      return <ProjectStoresList />;
    case 'attachments':
      return <ProjectAttachments />;
    default:
      return <ProjectDashboard />;
  }
}

// Port of live-repo projectManagement/projects/profile/ProjectProfile.tsx: the project's name
// and reference, then its tabs.
// WEB-QUIRK: web has no page gate on the profile (only the menu entry and the Projects list
// are gated); kept.
export function ProjectProfile({ route }: Props) {
  const { id } = route.params;

  return (
    <ProjectProfileProvider key={id} id={id}>
      <ProjectProfileContent />
    </ProjectProfileProvider>
  );
}

function ProjectProfileContent() {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission, hasOrganizationRole } = useAuth();
  const profile = useProjectProfile();
  const { project, projectId } = profile;
  const [selectedTab, setSelectedTab] = useState<TabKey>(() => savedTab);
  // Tabs opened so far, kept mounted (see TabPanel).
  const [visitedTabs, setVisitedTabs] = useState<TabKey[]>(() => [savedTab]);

  // Web keeps the profile on screen while the project reloads (e.g. after an edit); mobile shows
  // a bar meanwhile.
  const isFetchingProject =
    useIsFetching({
      queryKey: projectKeys.projects.detail(authOrganization?.organization.id, projectId),
    }) > 0;

  // ---------- tabs ----------
  const canManageTeam =
    hasOrganizationRole('Administrator') ||
    checkOrganizationPermission(PERMISSIONS.PROJECTS_MANAGE_TEAM);
  const visibleTabs = TABS.filter(
    (tab) => (tab !== 'claims' || !!project.client_id) && (tab !== 'users' || canManageTeam)
  );

  // Web falls back to dashboard when the users tab is hidden. Mobile does the same for a hidden
  // claims tab (web would still render the claims list under no selected tab).
  const activeTab = visibleTabs.includes(selectedTab) ? selectedTab : 'dashboard';
  const mountedTabs = visibleTabs.filter((tab) => tab === activeTab || visitedTabs.includes(tab));

  const selectTab = (tab: TabKey) => {
    saveTab(tab);
    setSelectedTab(tab);
    setVisitedTabs((current) => (current.includes(tab) ? current : [...current, tab]));
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <ProgressBar indeterminate visible={isFetchingProject} />

      {/* ---------- header ---------- */}
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[styles.name, { color: palette.textPrimary }]}>
          {project.name}
        </Text>
        {project.reference ? (
          <Text style={{ color: palette.textSecondary }}>{project.reference}</Text>
        ) : null}
      </View>

      {/* ---------- tab bar ---------- */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabs}
        accessibilityRole="tablist"
        style={styles.tabBar}
      >
        {visibleTabs.map((tab) => {
          const selected = tab === activeTab;
          return (
            <Chip
              key={tab}
              selected={selected}
              showSelectedCheck={false}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => selectTab(tab)}
              style={selected ? { backgroundColor: palette.primary } : null}
              textStyle={selected ? { color: palette.primaryContrast } : null}
            >
              {t.tabs[tab]}
            </Chip>
          );
        })}
      </ScrollView>

      {/* ---------- tab content ---------- */}
      {/* The lists are FlatLists: they sit in a flex View, never inside a ScrollView. */}
      <View style={styles.flex}>
        {mountedTabs.map((tab) => (
          <TabPanel key={tab} visible={tab === activeTab}>
            {isTabLoading(tab, profile) ? <Loading /> : tabContent(tab)}
          </TabPanel>
        ))}
      </View>
    </View>
  );
}

// Mobile: a tab the user has opened stays mounted when they switch away (web renders only the
// open tab), so its list keeps its data, scroll position and pages. Like React Navigation's
// ResourceSavingView, a hidden tab keeps its size but moves off screen, and ignores touches
// and screen readers.
function TabPanel({ visible, children }: { visible: boolean; children: React.ReactNode }) {
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.panel]}
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
    >
      <View collapsable={false} style={visible ? styles.flex : styles.offscreen}>
        {children}
      </View>
    </View>
  );
}

// How far a hidden tab moves (React Navigation's ResourceSavingView uses the same offset).
const OFFSCREEN = 30000;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  header: { paddingHorizontal: 16, paddingTop: 12 },
  name: { fontFamily: fonts.bold, fontSize: 20 },
  panel: { overflow: 'hidden' },
  offscreen: { flex: 1, top: OFFSCREEN },
  tabBar: { flexGrow: 0 },
  tabs: { gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
});
