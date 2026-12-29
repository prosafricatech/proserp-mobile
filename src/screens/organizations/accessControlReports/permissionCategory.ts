// Port of live-repo organizations/accessControlReports/permissionCategory.ts, which mirrors the
// backend's App\Support\Reports\PermissionCategory::label(): a permission's category is the
// module(s) it is gated behind, else "Core" (always available) or "Other" (neither). The Roles
// tab of the organization profile groups permissions by another map; the two stay separate, as on
// web.

import { dictionary } from '../../../i18n';

const t = dictionary.admin.accessControlReports;

// Web's labels for the two groups no module names. They stay the group's identity (so the groups
// sort as on web and on the backend); categoryLabel() shows them in the user's language.
const CORE = 'Core';
const OTHER = 'Other';

export type CategorizablePermission = {
  name: string;
  is_core?: boolean;
  modules?: { id: number; name: string }[];
};

export function permissionCategory(permission: CategorizablePermission): string {
  const modules = permission.modules ?? [];
  if (modules.length > 0) {
    return modules
      .map((module) => module.name)
      .sort()
      .join(' / ');
  }
  return permission.is_core ? CORE : OTHER;
}

/** The categories in alphabetical order, each with its permissions sorted by name. */
export function groupPermissionsByCategory<T extends CategorizablePermission>(permissions: T[]) {
  const groups = new Map<string, T[]>();

  for (const permission of permissions) {
    const category = permissionCategory(permission);
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category)!.push(permission);
  }

  return Array.from(groups.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([category, items]) => ({
      category,
      permissions: items.slice().sort((a, b) => a.name.localeCompare(b.name)),
    }));
}

/**
 * The category as shown on screen and in the PDF. Web hardcodes "Core" and "Other" in English;
 * mobile translates them (module names come from the backend and stay as they are).
 */
export function categoryLabel(category: string) {
  if (category === CORE) return t.categories.core;
  if (category === OTHER) return t.categories.other;
  return category;
}
