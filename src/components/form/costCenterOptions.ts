import { dictionary } from '../../i18n';
import type { SelectOption } from './SelectField';

// Port of the option building in live-repo masters/costCenters/CostCenterSelector.tsx
// (single select), shared by every single cost center picker. Web groups options under type
// headers; mobile shows the group as the option's description, in the same order.

export const NOT_SPECIFIED_COST_CENTER = '-1';

export type CostCenterLike = { id: number | string; name: string; type?: string | null };

const types = dictionary.dashboard.costCenterTypes;

// Web groupOrder: "Not Specified" first, manual cost centers, then the auto-created ones.
const GROUP_RANK: Record<string, number> = {
  Unassigned: -1,
  '': 0,
  'Work Center': 1,
  'Sales Outlet': 2,
  'Fuel Station': 3,
  Project: 4,
};
const GROUP_LABEL: Record<string, string> = {
  'Work Center': types.workCenter,
  'Sales Outlet': types.salesOutlet,
  'Fuel Station': types.fuelStation,
  Project: types.project,
};

// Same lookup as web: a missing/null type is not a known key, so it ranks last.
const groupRank = (type?: string | null) =>
  GROUP_RANK[String(type)] ?? Object.keys(GROUP_RANK).length;

const groupLabel = (type?: string | null) =>
  !type || type === 'Unassigned' ? types.unspecified : (GROUP_LABEL[type] ?? type);

export function costCenterOptions(
  costCenters: CostCenterLike[],
  {
    withNotSpecified = false,
    removedIds = [],
  }: { withNotSpecified?: boolean; removedIds?: (number | string | null | undefined)[] } = {}
): SelectOption[] {
  const notSpecified: CostCenterLike = {
    id: NOT_SPECIFIED_COST_CENTER,
    name: dictionary.processApproval.form.extra.notSpecified,
    type: 'Unassigned',
  };
  const list = withNotSpecified ? [notSpecified, ...costCenters] : costCenters;
  return list
    .filter((center) => !removedIds.some((removed) => String(removed) === String(center.id)))
    .sort((a, b) => groupRank(a.type) - groupRank(b.type))
    .map((center) => ({
      value: String(center.id),
      label: center.name,
      description: groupLabel(center.type),
    }));
}
