// Port of the search and ordering helpers of live-repo projectManagement/projects/profile/
// deliverables/DeliverableGroupsListItem.jsx (filterChildrenGroups, the top-level filter and
// sort) and the deliverable search of its accordion.

import type {
  Deliverable,
  DeliverableGroup,
} from '../../../../../api/modules/projectManagement/types';

// A group as the tab shows it. Web replaces a searched sub-group with a copy that holds only the
// matching deliverables and sub-groups; mobile keeps the group itself apart from what is shown,
// so the forms and the add / delete gates always read the group's real contents.
export type GroupNode = {
  group: DeliverableGroup;
  // What the searches above this group leave visible (everything when nothing is searched).
  deliverables: Deliverable[];
  children: GroupNode[];
};

// Web normalizedQuery.
export const normalizeQuery = (query: string) => query.trim().toLowerCase();

const includes = (value: string | null | undefined, query: string) =>
  !!value?.toLowerCase().includes(query);

// One shared empty list, so a group without deliverables keeps the same array between renders.
const NO_DELIVERABLES: Deliverable[] = [];

// A group with everything it holds (no search applied).
export function groupNode(group: DeliverableGroup): GroupNode {
  return {
    group,
    deliverables: group.deliverables || NO_DELIVERABLES,
    children: (group.children || []).map(groupNode),
  };
}

// Web: a group's deliverables whose description holds the query.
export const filterDeliverables = (deliverables: Deliverable[], query: string) =>
  query
    ? deliverables.filter((deliverable) => includes(deliverable.description, query))
    : deliverables;

// Web filterChildrenGroups: a sub-group stays when its name or description holds the query, or
// when any of its deliverables or nested sub-groups do. It then shows only the matching
// deliverables and sub-groups (a group that matches by name may show none).
export function filterChildNodes(children: GroupNode[], query: string): GroupNode[] {
  if (!query) return children;

  return children.reduce<GroupNode[]>((kept, child) => {
    const filteredChildren = filterChildNodes(child.children, query);
    const filteredDeliverables = filterDeliverables(child.deliverables, query);
    const selfMatches =
      includes(child.group.name, query) || includes(child.group.description, query);

    if (selfMatches || filteredDeliverables.length > 0 || filteredChildren.length > 0) {
      kept.push({
        group: child.group,
        deliverables: filteredDeliverables,
        children: filteredChildren,
      });
    }
    return kept;
  }, []);
}

// Web filteredGroups: the tab's search matches the top-level groups' name or description only,
// and keeps each matching group whole.
export const filterTopGroups = (groups: DeliverableGroup[], query: string) =>
  query
    ? groups.filter((group) => includes(group.name, query) || includes(group.description, query))
    : groups;

// Web sortedDeliverableGroups: the top-level groups by position_index, groups without one last.
// The comparator is web's own (a missing position compares as NaN, i.e. as equal).
export const sortByPosition = (groups: DeliverableGroup[]) =>
  [...groups].sort((a, b) => {
    if (a.position_index === null) return 1;
    if (b.position_index === null) return -1;
    return Number(a.position_index) - Number(b.position_index);
  });
