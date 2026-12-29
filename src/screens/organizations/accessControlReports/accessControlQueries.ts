// Query keys and options of the access control reports, under
// ['accessControlReports', organizationId, ...]. Web keeps no query keys here: each tab fetches its
// report in an effect when it opens (its tab panels unmount when closed), keeps the rows in state
// and shows only a progress bar while they load.
//
// Web fetch → mobile key:
// - RolesPermissionsReport (GET /access-control/reports/roles-permissions) → rolesPermissions(org).
// - UsersRolesReport (GET /access-control/reports/users-roles) → usersRoles(org).
// - ApprovalChainsReport (GET /access-control/reports/approval-chains) → approvalChains(org).
//
// Invalidations: none. The reports change nothing, and the "PDF exported" calls only log the
// export. Every tab asks the server again each time it opens (REPORT_QUERY_OPTIONS), so changes
// made elsewhere (roles, users, approval chains) show the next time a tab opens, as on web.
// Online only: nothing here is saved on the device (no persistedQuery).

import type { QueryKey } from '@tanstack/react-query';

type OrganizationId = number | string | undefined;

const root = (organizationId: OrganizationId): QueryKey => ['accessControlReports', organizationId];

export const accessControlKeys = {
  /** Every access control report of the organization. */
  all: root,
  rolesPermissions: (organizationId: OrganizationId): QueryKey => [
    ...root(organizationId),
    'rolesPermissions',
  ],
  usersRoles: (organizationId: OrganizationId): QueryKey => [...root(organizationId), 'usersRoles'],
  approvalChains: (organizationId: OrganizationId): QueryKey => [
    ...root(organizationId),
    'approvalChains',
  ],
};

/**
 * Web reads each report fresh when its tab opens: stale at once, so a tab that mounts fetches
 * again; it does not fetch on its own when the connection returns.
 */
export const REPORT_QUERY_OPTIONS = { staleTime: 0, refetchOnReconnect: false } as const;
