import type en from '../../en/organizationProfile/users';

// Swahili for dictionary.organizationProfile.users; typed against the English file.
const users: typeof en = {
  // ---- Copied from web dictionary.organizations.profile.usersTab
  // (src/dictionaries/sw/organizations/organizations.json). ----
  listItem: {
    tooltip: {
      status: 'Hali ya Mtumiaji',
      roles: 'Majukumu Aliyopewa',
      email: 'Barua Pepe',
      phone: 'Namba ya Simu',
      name: 'Jina Kamili',
    },
    actions: {
      editRoles: 'Hariri Majukumu',
      detach: 'Muondoe Mtumiaji',
      leave: 'Ondoka Katika Shirika',
      confirmDetachTitle: 'Ondoa {userName}?',
      confirmDetachContent: 'Futa ufikiaji wote wa shirika kwa mtumiaji huyu',
      confirmLeaveTitle: 'Ondoka {organizationName}?',
      confirmLeaveContent: 'Hutaweza kufikia shirika hadi utakapowekwa tena',
    },
    messages: {
      detachSuccess: 'Mtumiaji ameondolewa kikamilifu',
      detachError: 'Hitilafu katika kuondoa mtumiaji',
      leaveSuccess: 'Umeondoka katika shirika',
      leaveError: 'Hitilafu katika kuondoka kwenye shirika',
      status: {
        active: 'Amefanya kazi',
        invited: 'Alialikwa',
        suspended: 'Amezuiwa',
      },
    },
  },
  actionTail: {
    listViewTooltip: 'Mtazamo wa Orodha',
    gridViewTooltip: 'Mtazamo wa Gridi',
    inviteUsersTooltip: 'Alika Watumiaji',
    inviteDialog: {
      title: 'Alika Watumiaji',
      form: {
        emailLabel: 'Barua Pepe',
        emailPlaceholder: 'Weka anwani za barua pepe (zitengwe na koma)',
        roleLabel: 'Chagua Jukumu',
        submitButton: 'Tuma Mialiko',
        addButton: 'Ongeza',
        successMessage: 'Mialiko imetumwa kikamilifu',
        errorMessage: 'Hitilafu katika kutuma mialiko',
        validation: {
          required: 'Barua pepe inahitajika',
          invalid: 'Umbizo batili la barua pepe',
          roleRequired: 'Tafadhali chagua angalau jukumu moja kwa kila mtumiaji aliyealikwa',
        },
        messages: {
          alreadyQueued: 'Mtumiaji tayari kwenye orodha ya kusubiri',
          alreadyMember: 'Mtumiaji tayari ni mwanachama au ana mwaliko unaosubiri',
          notFound:
            'Hakuna mtumiaji mwenye barua pepe hiyo. Mialiko ya kujiandikisha itatumwa badala yake.',
          error: 'Hitilafu imetokea',
          success: 'Mialiko imeongezwa kikamilifu',
        },
      },
    },
  },
  changeRoles: {
    dialog: {
      title: 'Badilisha Majukumu ya {userName}',
      saveButton: 'Hifadhi',
      cancelButton: 'Ghairi',
      messages: {
        success: 'Majukumu yamesasishwa kikamilifu',
        error: 'Hitilafu katika kuhifadhi majukumu',
      },
      validation: {
        noChanges: 'Hakuna mabadiliko yaliyofanywa kwa majukumu',
      },
    },
  },

  // ---- Mobile: web hardcodes "Not Registered" in English (InvitationForm); the rest are
  // accessibility labels and buttons for controls web shows as bare icons. ----
  mobile: {
    notRegistered: 'Hajasajiliwa',
    showRoles: 'Onyesha majukumu',
    hideRoles: 'Ficha majukumu',
    removeInvitee: 'Ondoa mwalikwa',
    close: 'Funga',
    cancel: 'Ghairi',
  },
};

export default users;
