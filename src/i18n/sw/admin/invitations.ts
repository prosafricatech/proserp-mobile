import type en from '../../en/admin/invitations';

// Swahili for dictionary.admin.invitations; typed against the English file.
const invitations: typeof en = {
  // ---- Mobile: web Invitations.tsx hardcodes its empty-list text in English. Web ends it with
  // "You can manage organizations here." and a link to the organizations page, which mobile
  // shows as a text button under the message. ----
  empty: 'Bado hakuna mialiko. Tafadhali subiri mialiko ionekane!',
  manageOrganizations: 'Unaweza kusimamia mashirika hapa',

  // ---- Mobile: web InvitationListItem.tsx hardcodes these in English. ----
  // The row's menu.
  accept: 'Kubali',
  decline: 'Kataa',
  // The confirmations (web DialogConfirm: Yes / No).
  acceptTitle: 'Kubali Mwaliko?',
  acceptMessage: 'Hii itaongeza {organizationName} kwenye orodha ya mashirika yako.',
  declineTitle: 'Kataa kujiunga na {organizationName}?',
  declineMessage: 'Aliyekualika atalazimika kukualika tena utakapohitaji kujiunga wakati mwingine!',
  yes: 'Ndiyo',
  // The messages after a response: the first when the server sends none.
  responseRecorded: 'Jibu limerekodiwa',
  somethingWentWrong: 'Hitilafu imetokea',
};

export default invitations;
