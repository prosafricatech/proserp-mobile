// Port of the query key live-repo invitations/Invitations.tsx gives its JumboRqList
// ('invitations', with the id and keyword params). Invitations belong to the signed-in user, not
// to an organization, and the screen opens with and without a loaded organization, so the key
// carries the user's id where other modules put the organization's: ['invitations', userId, ...].
// The list (ProsRqList) passes `list` as its queryKey and appends { keyword, filters } itself.
// Online only: nothing here is saved on the device (no persistedQuery).
//
// Invalidations (web lists; "mobile" marks additions on purpose):
// - Accept or decline (web ['invitations'], in a `finally`, so after a failure too):
//   invitationKeys.all.
// - Accept: mobile also refreshes the organizations list (organizationsListKey), after a failure
//   too. Web loads that list afresh whenever /organizations opens; on mobile the Organizations
//   screen stays mounted (below this screen, or in the stack), so its list would not show the
//   organization just joined.

import type { QueryKey } from '@tanstack/react-query';

type UserId = number | string | undefined;

export const invitationKeys = {
  /** Every invitations key, of any user (web's ['invitations']). */
  all: ['invitations'] as QueryKey,

  /** The signed-in user's invitations list (ProsRqList adds the keyword). */
  list: (userId: UserId): QueryKey => ['invitations', userId, 'list'],
};

/**
 * OrganizationsScreen's list key, ['organizations', search], without the search: every search of
 * the organizations list. The screen writes its key inline and refreshes it with this prefix too
 * (auto-load, the organization form). It also matches the ['organizations', id, 'users'] keys
 * some forms use, which only refetch while shown.
 */
export const organizationsListKey: QueryKey = ['organizations'];
