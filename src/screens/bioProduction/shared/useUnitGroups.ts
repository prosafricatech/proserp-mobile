// Port of live-repo bioProduction/useUnitGroups.ts. The query itself is
// useBioUnitGroupOptions in bioReferenceQueries.ts (saved on the device for the offline
// measurement form); it is also exported here under web's name.

import type { BioUnitGroup } from '../../../api/modules/bioProduction/types';
import type { BioOption } from './BioSelect';

export { useBioUnitGroupOptions as useUnitGroups } from './bioReferenceQueries';

/**
 * The groups as choices, labelled by their full path ("Line 3 › Group 1"). A group's own
 * branch can be left out (for choosing its parent).
 */
export const unitGroupOptions = (
  groups: BioUnitGroup[] = [],
  leaveOutBranchOf?: number
): BioOption[] => {
  const branch = new Set<number>();
  if (leaveOutBranchOf) {
    branch.add(leaveOutBranchOf);
    let grew = true;
    while (grew) {
      grew = false;
      groups.forEach((group) => {
        if (group.parent_id && branch.has(group.parent_id) && !branch.has(group.id)) {
          branch.add(group.id);
          grew = true;
        }
      });
    }
  }

  return groups
    .filter((group) => !branch.has(group.id))
    .map((group) => ({ value: group.id, label: group.path }));
};
