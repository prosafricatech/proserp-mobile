// Port of the query keys the live-repo organization profile writes inline: one factory for the
// profile shell and its Users, Roles and Subscriptions tabs, under
// ['organizationProfile', organizationId, ...], except the details, which share
// OrganizationFormScreen's ['organizationDetails', id] so that saving the form refreshes the
// profile header. `organizationId` is the profile's organization, which is always the loaded one
// (the page sends anyone else to the dashboard); pass `organization.id` as the tabs receive it.
// The factory turns it into a string, so number and string ids share a key.
// Lists rendered by ProsRqList pass a `list` key as `queryKey`; ProsRqList appends { keyword,
// filters } itself. The organization profile is online only (no persistedQuery).
// Owner: scaffold (S0); ask the coordinator to change this file.
//
// Web key → mobile key:
// - ['showOrganization', { id }] (OrganizationProfileProvider) → details(org): the shell's query.
// - 'organizationUsers_<id>' (UsersList; params keyword, page, limit) → users.list(org).
// - ['organizationRoles', id] (the Roles tab) and 'organizationRoles_<id>' (ChangeUserRoles and
//   InvitationForm, the same GET /organizations/{id}/roles) → roles(org): one key.
// - ['organizationPermissionsOptions', id] (the Roles tab) → permissionOptions(org).
// - ['modules'] (SubscriptionsForm's module options) → subscriptions.moduleOptions(org).
// - The Subscriptions tab lists authOrganization.organization.active_subscriptions (useAuth), so
//   it has no list key.
//
// Invalidations (web lists; "mobile" marks additions on purpose):
// - Invite users, change a user's roles, detach a user (web 'organizationUsers_<id>'):
//   users.list(org).
// - New role, role update, role delete, save role permissions (web ['organizationRoles', id], or
//   every ['organizationRoles']): roles(org). Mobile: also users.list(org) after an update or a
//   delete (the Users tab stays mounted and shows role names).
// - Subscription create (web reloads the page, which reloads the signed-in organization):
//   mobile calls refreshAuth(), since the tab reads active_subscriptions from useAuth. Web shows
//   edit, duplicate and delete only on ProsControl's list (isFromProsAfricanSubscriptions), so
//   the profile has no other subscription mutation.
// - Leave the organization: web shows its message and opens /organizations; no key.

import type { QueryKey } from '@tanstack/react-query';

type OrganizationId = number | string | null | undefined;

const orgId = (organizationId: OrganizationId) =>
  organizationId === null || organizationId === undefined ? undefined : String(organizationId);

const root = (organizationId: OrganizationId): QueryKey => [
  'organizationProfile',
  orgId(organizationId),
];
const usersRoot = (organizationId: OrganizationId): QueryKey => [...root(organizationId), 'users'];
const subscriptionsRoot = (organizationId: OrganizationId): QueryKey => [
  ...root(organizationId),
  'subscriptions',
];

export const orgProfileKeys = {
  /** Every profile key except the details. */
  all: root,

  /** GET /organizations/{id}: the profile's organization (shared with OrganizationFormScreen). */
  details: (organizationId: OrganizationId): QueryKey => [
    'organizationDetails',
    orgId(organizationId),
  ],

  users: {
    all: usersRoot,
    /** The organization's users (ProsRqList adds the keyword). */
    list: (organizationId: OrganizationId): QueryKey => [...usersRoot(organizationId), 'list'],
  },

  /** The organization's roles (the Roles tab, the invite form, Edit Roles). */
  roles: (organizationId: OrganizationId): QueryKey => [...root(organizationId), 'roles'],

  /** Every permission a role can be given (the Roles tab). */
  permissionOptions: (organizationId: OrganizationId): QueryKey => [
    ...root(organizationId),
    'permissionOptions',
  ],

  subscriptions: {
    all: subscriptionsRoot,
    /** The modules a subscription can include, with their rates (the add / edit form). */
    moduleOptions: (organizationId: OrganizationId): QueryKey => [
      ...subscriptionsRoot(organizationId),
      'moduleOptions',
    ],
  },
};
