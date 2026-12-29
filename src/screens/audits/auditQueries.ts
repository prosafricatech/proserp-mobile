// Port of the query keys live-repo audits/AuditTrailPage.tsx writes inline, all under
// ['auditTrail', organizationId, ...]. The list rendered by ProsRqList passes a `list` key as
// `queryKey`; ProsRqList appends { keyword, filters } itself and pages with its page param.
// A call without its trailing arguments is the prefix of the longer keys.
// The audit trail is online only: nothing here is saved on the device (no persistedQuery).
//
// Web key → mobile key:
// - ['audits-filter-options'] (the Action and Resource filters) → filterOptions(org).
// - ['audits-list', tab, listParams] (both tabs) → list(org, tab).
// - ['audits-one', id, scope] (the entry dialog; scope 'auth' asks the core schema) →
//   entry(org, id, scope).
// - ['audits-history', resource, id] (the resource history dialog) → history(org, resource, id).
//
// Invalidations: none. The page only reads; web has no mutation here.

import type { QueryKey } from '@tanstack/react-query';

type OrganizationId = number | string | undefined;

/** Web's two tabs: the organization's activity and the auth trail. */
export type AuditTab = 'organization' | 'auth';

// The key up to the first part not given (undefined), so shorter calls are prefixes.
const key = (base: QueryKey, ...parts: unknown[]): QueryKey => {
  const end = parts.indexOf(undefined);
  return [...base, ...(end === -1 ? parts : parts.slice(0, end))];
};

const root = (organizationId: OrganizationId) => ['auditTrail', organizationId];

export const auditKeys = {
  all: root,

  /** The Action (events) and Resource filter options. */
  filterOptions: (organizationId: OrganizationId) => [...root(organizationId), 'filterOptions'],

  /** A tab's list (ProsRqList adds the keyword and the date, action and resource filters). */
  list: (organizationId: OrganizationId, tab?: AuditTab) => key(root(organizationId), 'list', tab),

  /** One entry, read from the tab it was opened in. */
  entry: (organizationId: OrganizationId, id?: string, scope?: AuditTab) =>
    key(root(organizationId), 'entry', id, scope),

  /** A record's history. */
  history: (organizationId: OrganizationId, resource?: string, id?: string) =>
    key(root(organizationId), 'history', resource, id),
};
