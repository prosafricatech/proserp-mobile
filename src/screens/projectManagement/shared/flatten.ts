import type {
  Deliverable,
  DeliverableGroup,
  ProjectTask,
  TimelineActivity,
} from '../../../api/modules/projectManagement/types';

// A task of the timeline with the activity it belongs to.
export type FlatTask = ProjectTask & {
  activity_id: number;
  activity_name: string;
  depth: number;
};

// Port of web getTaskOptions (TasksForm, SubContractTasks, TaskProgress): every task of the
// project's timeline, depth first (an activity's tasks, then its child activities' tasks). Web
// picks a few fields per form; this keeps the whole task, so each form reads what it needs
// (TasksForm and SubContractTasks also format start_date / end_date as YYYY-MM-DD).
export function flattenTasks(
  activities: TimelineActivity[] | undefined | null,
  depth = 0
): FlatTask[] {
  if (!Array.isArray(activities)) return [];
  return activities.flatMap((activity) => [
    ...(activity.tasks || []).map((task) => ({
      ...task,
      activity_id: activity.id,
      activity_name: activity.name,
      depth,
    })),
    ...flattenTasks(activity.children, depth + 1),
  ]);
}

// A deliverable with its group's names (web ClaimedDeliverablesItemForm option).
export type FlatDeliverable = Deliverable & {
  group_id: number;
  group_name: string;
  // The top-level group it falls under (the group itself at the top level).
  top_group_name: string;
  unit_symbol?: string;
  depth: number;
};

// Port of web getAllDeliverables (ClaimedDeliverablesItemForm) and the deliverable toOptions
// of DeliverablesForm / TasksForm: every deliverable, depth first (a group's deliverables, then
// its child groups'). Web picks a few fields per form; this keeps the whole deliverable and adds
// group_name, top_group_name and unit_symbol (measurement_unit.symbol) the claim form shows.
export function flattenDeliverables(
  groups: DeliverableGroup[] | undefined | null,
  topGroupName?: string,
  depth = 0
): FlatDeliverable[] {
  if (!Array.isArray(groups)) return [];
  return groups.flatMap((group) => {
    const currentTopGroupName = topGroupName || group.name || '';
    return [
      ...(group.deliverables || []).map((deliverable) => ({
        ...deliverable,
        group_id: group.id,
        group_name: group.name || '',
        top_group_name: currentTopGroupName,
        unit_symbol: deliverable.measurement_unit?.symbol,
        depth,
      })),
      ...flattenDeliverables(group.children, currentTopGroupName, depth + 1),
    ];
  });
}
