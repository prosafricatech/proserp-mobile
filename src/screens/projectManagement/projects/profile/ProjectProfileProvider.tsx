import { useQuery } from '@tanstack/react-query';
import React, { createContext, useContext, useMemo, type ReactNode } from 'react';
import { budgetsApi, type BudgetListRow } from '../../../../api/modules/accounts/budgets/services';
import { deliverablesApi } from '../../../../api/modules/projectManagement/deliverables/services';
import { projectsApi } from '../../../../api/modules/projectManagement/projects/services';
import type {
  DeliverableGroup,
  Project,
  TimelineActivity,
} from '../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../auth/AuthProvider';
import { ErrorState, Loading } from '../../../../components/common/ScreenState';
import { projectKeys, projectTimelineActivitiesKey } from '../../projectQueries';

// Port of live-repo projectManagement/projects/profile/ProjectProfileProvider.jsx, plus the
// shell queries web's ProjectProfile.tsx runs and pushes into the context (deliverables, the
// timeline and the project budgets). Every profile tab reads the project from here, the way web
// tabs call useProjectProfile().
//
// PORTAL RULE: useProjectProfile() only works in the screen tree, under this provider.
// Anything rendered in a react-native-paper <Portal> (FormDialog, FullScreenDialog,
// DocumentViewer, ConfirmDialog, Dialog / Modal, Menu) mounts under the Portal.Host above the
// navigators, outside this provider, and would throw. Read the context in the tab and pass what
// a dialog or form needs as props. A component that *returns* <FormDialog> may still call it at
// its top level (that part renders in the screen tree); its children inside the dialog may not.
// useAuth(), React Query and the theme do work inside Portals; navigate from them with
// navigationRef (src/navigation/navigationRef.ts).

export type ProjectProfileContextValue = {
  project: Project;
  projectId: number;
  // GET /projects/{id}/deliverables: the group tree (web deliverable_groups).
  deliverableGroups: DeliverableGroup[];
  // GET /projects/{id}/activities: the activity tree (web projectTimelineActivities).
  timelineActivities: TimelineActivity[];
  // The first page of GET /budgets?id&cost_center_id (web projectBudgets = budgetsData.data).
  projectBudgets: BudgetListRow[];
  deliverablesLoading: boolean;
  timelineLoading: boolean;
  budgetsLoading: boolean;
  refetchProject: () => void;
};

const ProjectProfileContext = createContext<ProjectProfileContextValue | null>(null);

export function useProjectProfile() {
  const value = useContext(ProjectProfileContext);
  if (!value) {
    throw new Error(
      'useProjectProfile must be used inside ProjectProfileProvider (never inside a Portal)'
    );
  }
  return value;
}

// Web staleTime of the shell queries.
const SHELL_STALE_TIME = 60_000;

const EMPTY_GROUPS: DeliverableGroup[] = [];
const EMPTY_ACTIVITIES: TimelineActivity[] = [];
const EMPTY_BUDGETS: BudgetListRow[] = [];

export function ProjectProfileProvider({ id, children }: { id: number; children: ReactNode }) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;

  // ---------- queries ----------
  const projectQuery = useQuery({
    queryKey: projectKeys.projects.detail(organizationId, id),
    queryFn: () => projectsApi.details(id),
  });
  const project = projectQuery.data;

  // Web starts these once the project has loaded; mobile starts them with the route id, so they
  // load alongside the project (same requests, same keys).
  const deliverablesQuery = useQuery({
    queryKey: projectKeys.deliverableGroups(organizationId, id),
    queryFn: () => deliverablesApi.groups(id),
    staleTime: SHELL_STALE_TIME,
  });

  // The budget form reads the same cache (raw activity tree) through this key.
  const timelineQuery = useQuery({
    queryKey: projectTimelineActivitiesKey(organizationId, id),
    queryFn: () => projectsApi.activities<TimelineActivity[]>(id),
    staleTime: SHELL_STALE_TIME,
  });

  const costCenterId = project?.cost_center?.id;
  const budgetsQuery = useQuery({
    queryKey: projectKeys.projectBudgets(organizationId, id, costCenterId),
    queryFn: () => budgetsApi.list({ id, cost_center_id: costCenterId }),
    enabled: !!project,
    staleTime: SHELL_STALE_TIME,
  });

  // ---------- context ----------
  const refetchProject = projectQuery.refetch;
  const value = useMemo<ProjectProfileContextValue | null>(
    () =>
      project
        ? {
            project,
            projectId: id,
            deliverableGroups: Array.isArray(deliverablesQuery.data)
              ? deliverablesQuery.data
              : EMPTY_GROUPS,
            timelineActivities: Array.isArray(timelineQuery.data)
              ? timelineQuery.data
              : EMPTY_ACTIVITIES,
            projectBudgets: budgetsQuery.data?.data ?? EMPTY_BUDGETS,
            deliverablesLoading: deliverablesQuery.isLoading,
            timelineLoading: timelineQuery.isLoading,
            budgetsLoading: budgetsQuery.isLoading,
            refetchProject: () => void refetchProject(),
          }
        : null,
    [
      project,
      id,
      deliverablesQuery.data,
      deliverablesQuery.isLoading,
      timelineQuery.data,
      timelineQuery.isLoading,
      budgetsQuery.data,
      budgetsQuery.isLoading,
      refetchProject,
    ]
  );

  // Web shows a skeleton while the project loads (and never handles a failed request).
  if (!value) {
    return projectQuery.isError ? (
      <ErrorState error={projectQuery.error} onRetry={() => void projectQuery.refetch()} />
    ) : (
      <Loading />
    );
  }

  return <ProjectProfileContext.Provider value={value}>{children}</ProjectProfileContext.Provider>;
}
