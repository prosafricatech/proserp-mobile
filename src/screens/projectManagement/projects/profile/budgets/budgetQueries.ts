import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { projectsApi } from '../../../../../api/modules/projectManagement/projects/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import type { BudgetTask } from './preview/budgetPreviewUtils';

// Query keys for budgets. Accounts > Budgets and a project's budgets (Project Management phase)
// share the ['accounts', organizationId, 'budgets'] prefix, so a create / edit / delete in either
// place refreshes both. Web uses ['budgets-list'], ['projectBudgets'], ['budgetItemsDetails'],
// ['editBudget'], ['budgetPosition'] and ['committedCostItems'].
type OrganizationId = number | string | undefined;

export const budgetKeys = {
  all: (organizationId: OrganizationId) => ['accounts', organizationId, 'budgets'],
  list: (organizationId: OrganizationId) => [...budgetKeys.all(organizationId), 'list'],
  details: (organizationId: OrganizationId, id: number) => [
    ...budgetKeys.all(organizationId),
    'details',
    id,
  ],
  // The same GET /budgets/{id} loaded for the edit / duplicate form (web ['editBudget', { id }]),
  // kept apart so a refresh of the expanded details never swaps the budget under an open form.
  edit: (organizationId: OrganizationId, id: number) => [
    ...budgetKeys.all(organizationId),
    'edit',
    id,
  ],
  position: (organizationId: OrganizationId, id: number) => [
    ...budgetKeys.all(organizationId),
    'position',
    id,
  ],
  committedCostItems: (organizationId: OrganizationId, budgetId: number, ledgerId: number) => [
    ...budgetKeys.all(organizationId),
    'committedCostItems',
    budgetId,
    ledgerId,
  ],
};

// Web ['projectTimelineActivities', project.id] (GET /projects/{id}/activities).
export const projectTimelineActivitiesKey = (
  organizationId: OrganizationId,
  projectId: number | undefined
) => ['projectManagement', organizationId, 'projectTimelineActivities', projectId];

type TimelineActivity = {
  tasks?: { id: number; name?: string }[];
  children?: TimelineActivity[];
};

// Web getTaskOptions: every task of the project's timeline, depth first.
export function getTaskOptions(activities: unknown): BudgetTask[] {
  if (!Array.isArray(activities)) return [];
  return (activities as TimelineActivity[]).flatMap((activity) => [
    ...(activity.tasks || []).map((task) => ({ id: task.id, label: task.name })),
    ...getTaskOptions(activity.children),
  ]);
}

// The project's tasks for "Group By Task". Web reads the project from useProjectProfile(), which is
// empty outside a project, so the query only runs on a project's budgets.
export function useProjectTasks(projectId: number | undefined) {
  const { authOrganization } = useAuth();
  const query = useQuery({
    queryKey: projectTimelineActivitiesKey(authOrganization?.organization.id, projectId),
    queryFn: () => projectsApi.activities(projectId!),
    enabled: !!projectId,
  });
  const tasks = useMemo(() => getTaskOptions(query.data), [query.data]);
  return { tasks, isFetching: query.isFetching };
}
