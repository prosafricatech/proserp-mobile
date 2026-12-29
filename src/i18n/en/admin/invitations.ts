// Admin and tools strings: Organizations > Invitations (accept or decline an invitation).
// Read as dictionary.admin.invitations. Owner: A1 (Files Shelf + Invitations).
// Web has no dictionary for this page (hardcoded English, tooltips from dictionary.tooltips);
// A1 adds the keys it needs.
// Keep keys aligned with src/i18n/sw/admin/invitations.ts.
const invitations = {
  // ---- Mobile: web Invitations.tsx hardcodes its empty-list text in English. Web ends it with
  // "You can manage organizations here." and a link to the organizations page, which mobile
  // shows as a text button under the message. ----
  empty: 'No invitations available yet. Please wait for invitations to appear!',
  manageOrganizations: 'You can manage organizations here',

  // ---- Mobile: web InvitationListItem.tsx hardcodes these in English. ----
  // The row's menu.
  accept: 'Accept',
  decline: 'Decline',
  // The confirmations (web DialogConfirm: Yes / No).
  acceptTitle: 'Accept Invitation?',
  acceptMessage: 'This will add {organizationName} to your organizations list.',
  declineTitle: 'Decline joining {organizationName}?',
  declineMessage: 'An inviter will have to reinvite you next time you need to join!',
  yes: 'Yes',
  // The messages after a response: the first when the server sends none.
  responseRecorded: 'Response recorded',
  somethingWentWrong: 'Something went wrong',
};

export default invitations;
