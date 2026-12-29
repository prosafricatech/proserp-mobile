import type {
  Deliverable,
  DeliverableGroup,
  ProjectTask,
  TimelineActivity,
} from '../../../api/modules/projectManagement/types';
import { dictionary, format } from '../../../i18n';

// Port of the "Position" options and the weight checks that live-repo repeats in
// DeliverableGroupForm, WBSForm (activities), DeliverablesForm and TasksForm: items on the same
// level share 100% of the weight, and an item is placed "At the beginning" or "After" a sibling.
//
// Typical use in a form (deliverable group shown):
//   const same = sameLevel(groupPositionOptions(groups), groupParentId(parentGroup, group));
//   const options = positionChoices(same, group);                 // the Position picker
//   const allocated = allocatedWeight(same, (o) => isSameItem(o, group));
//   yup ... .test('check-total', '', function (value) {
//     const error = totalWeightError(allocated, value);
//     return error ? this.createError({ message: error }) : true;
//   })
//   on pick: setValue('position_index', positionIndexFor(option))

const sh = dictionary.projectManagement.core.shared;

// One Position option: "At the beginning" (id and position_index null) or an existing item.
// Fields are copied as the backend sends them (web compares them strictly).
export type PositionOption = {
  id: number | null;
  name: string;
  position_index?: number | null;
  weighted_percentage?: number | string | null;
  // The group / activity it sits under (null = top level); the deliverable's group.
  parent_id?: number | null;
  depth?: number;
};

type TreeNode = {
  id: number;
  name: string;
  weighted_percentage?: number | null;
  position_index?: number | null;
  children?: TreeNode[];
};

// Web toOptions of DeliverableGroupForm and WBSForm: every node of the tree, depth first, named
// "After - {name}", with the parent it sits under in the tree.
function treeOptions(
  nodes: TreeNode[] | undefined,
  depth = 0,
  parentId: number | null = null
): PositionOption[] {
  if (!Array.isArray(nodes)) return [];
  return nodes.flatMap((node) => [
    {
      name: format(sh.afterName, { name: node.name }),
      depth,
      id: node.id,
      parent_id: parentId,
      weighted_percentage: node.weighted_percentage,
      position_index: node.position_index,
    },
    ...treeOptions(node.children, depth + 1, node.id),
  ]);
}

// ---------- Position options per kind ----------

export const groupPositionOptions = (groups: DeliverableGroup[] | undefined) => treeOptions(groups);

export const activityPositionOptions = (activities: TimelineActivity[] | undefined) =>
  treeOptions(activities);

// Web DeliverablesForm toOptions: every deliverable of every group, named
// "After: {description}"; parent_id is the deliverable's group.
export function deliverablePositionOptions(
  groups: DeliverableGroup[] | undefined,
  depth = 0
): PositionOption[] {
  if (!Array.isArray(groups)) return [];
  return groups.flatMap((group) => [
    ...(group.deliverables || []).map((deliverable: Deliverable) => ({
      name: format(sh.afterDescription, { description: deliverable.description }),
      id: deliverable.id,
      position_index: deliverable.position_index,
      weighted_percentage: deliverable.weighted_percentage,
      parent_id: deliverable.project_deliverable_group_id,
      depth,
    })),
    ...deliverablePositionOptions(group.children, depth + 1),
  ]);
}

// Web TasksForm: the activity's tasks, minus the task being edited (matched by id), named
// "After - {name}". They are already one level, so no sameLevel() call is needed.
export function taskPositionOptions(
  activityTasks: ProjectTask[] | undefined,
  editing?: { id: number } | null
): PositionOption[] {
  return (activityTasks || [])
    .filter((task) => !editing || task.id !== editing.id)
    .map((task) => ({
      name: format(sh.afterName, { name: task.name }),
      id: task.id,
      position_index: task.position_index,
      weighted_percentage: task.weighted_percentage,
    }));
}

// ---------- Same level ----------

// Web DeliverableGroupForm: under the group being added to, else the edited group's parent,
// else the top level.
export const groupParentId = (
  parentGroup?: { id: number } | null,
  group?: { parent_group_id?: number | null } | null
) => (parentGroup ? parentGroup.id : group ? group.parent_group_id : null);

// Web WBSForm: under the activity being added to, else the edited activity's parent, else the
// top level.
export const activityParentId = (
  parentActivity?: { id: number } | null,
  activity?: { parent_id?: number | null } | null
) => (parentActivity ? parentActivity.id : activity ? activity.parent_id : null);

// Web DeliverablesForm: the group being added to, else the edited deliverable's group.
export const deliverableGroupId = (
  group?: { id: number } | null,
  deliverable?: { project_deliverable_group_id?: number | null } | null
) => (group ? group.id : deliverable ? deliverable.project_deliverable_group_id : null);

// The options on one level. WEB-QUIRK: the comparison is strict, so an edited item whose parent
// field is missing (undefined) matches no sibling, as on web.
export const sameLevel = (options: PositionOption[], parentId: number | null | undefined) =>
  options.filter((option) => option.parent_id === parentId);

// ---------- Picker and value ----------

// Web positionIndexOptions: "At the beginning", then the same-level items. When editing, web
// drops every option at the item's own position_index.
export function positionChoices(
  sameLevelOptions: PositionOption[],
  editing?: { position_index?: number | null } | null
): PositionOption[] {
  const options: PositionOption[] = [
    { id: null, name: sh.atTheBeginning, position_index: null },
    ...sameLevelOptions,
  ];
  return editing
    ? options.filter((option) => option.position_index !== editing.position_index)
    : options;
}

// Web: position_index = newValue && newValue.position_index + 1, so "At the beginning" gives 1,
// "After X" gives X's position + 1 and a cleared picker gives null.
export const positionIndexFor = (option: PositionOption | null) =>
  option ? (option.position_index ?? 0) + 1 : null;

// Groups, activities and deliverables recognise the edited item by its position_index (web).
export const isSameItem = (
  option: PositionOption,
  editing?: { position_index?: number | null } | null
) => !!editing && option.position_index === editing.position_index;

// ---------- Weight checks ----------

// Web "check-total": the weight already given to the other items on the level. Tasks leave the
// edited task out by id, the other kinds by position_index (pass isSameItem).
// Weights are summed as numbers (web adds them as they come).
export function allocatedWeight<T extends { weighted_percentage?: number | string | null }>(
  items: T[],
  isSelf?: (item: T) => boolean
): number {
  return items.reduce(
    (total, item) => total + (isSelf?.(item) ? 0 : Number(item.weighted_percentage) || 0),
    0
  );
}

// The "Total percentage should not exceed 100%" message when allocated + value goes over 100.
// Groups and deliverables skip the check while their (optional) weight is empty. Tasks pass
// sh.totalExceedsActivity as the message.
export function totalWeightError(
  allocated: number,
  value: number | null | undefined,
  message: string = sh.totalExceeds
): string | undefined {
  if (value === null || value === undefined || Number.isNaN(value)) return undefined;
  return allocated + value > 100 ? format(message, { total: allocated }) : undefined;
}
