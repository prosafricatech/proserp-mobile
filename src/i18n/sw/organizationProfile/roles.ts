import type en from '../../en/organizationProfile/roles';

// Swahili for dictionary.organizationProfile.roles; typed against the English file.
const roles: typeof en = {
  // ---- Copied from web dictionary.organizations.profile.rolesTab
  // (src/dictionaries/sw/organizations/organizations.json). ----
  newRoleForm: {
    labels: {
      name: 'Jina',
      description: 'Maelezo',
    },
    validation: {
      nameRequired: 'Jina la jukumu linahitajika',
    },
    buttons: {
      add: 'Ongeza',
      edit: 'Hariri Jukumu',
      update: 'Sasisha',
      cancel: 'Ghairi',
    },
    messages: {
      success: 'Jukumu limeongezwa kikamilifu',
      error: 'Hitilafu katika kuongeza jukumu',
    },
  },
  roleManagement: {
    search: 'Tafuta',
    selectAll: 'Chagua Zote',
    buttons: {
      delete: 'Futa',
      save: 'Hifadhi',
      confirmDelete: {
        title: 'Futa jukumu {roleName}?',
        content: 'Watumiaji wote wenye jukumu hili hawata kuwa nalo tena',
      },
    },
    messages: {
      deleteSuccess: 'Jukumu limefutwa kikamilifu',
      deleteError: 'Hitilafu katika kufuta jukumu',
      updateSuccess: 'Ruhusa za jukumu zimesasishwa kikamilifu',
      updateError: 'Hitilafu katika kusasisha ruhusa za jukumu',
      noChanges: 'Hakuna mabadiliko yaliyofanywa kwa ruhusa',
    },
  },

  // ---- Web hardcodes these in English (OrganizationRoles.tsx). ----
  updateRoleMessages: {
    success: 'Jukumu limesasishwa kikamilifu',
    error: 'Hitilafu katika kusasisha jukumu',
  },
  permissionGroups: {
    shared: 'Pamoja / Shirika',
    uncategorized: 'Bila kundi',
  },

  // ---- Mobile: the permissions dialog and the role card's controls. ----
  mobile: {
    permissions: 'Ruhusa',
    openPermissions: 'Fungua ruhusa za {roleName}',
    editRole: 'Hariri jukumu {roleName}',
    deleteRole: 'Futa jukumu {roleName}',
    close: 'Funga',
    noMatches: 'Hakuna ruhusa zinazolingana na utafutaji wako',
    selectedCount: '{selected} kati ya {total} zimechaguliwa',
  },
};

export default roles;
