import type en from '../../en/organizationProfile/common';

// Swahili for dictionary.organizationProfile.common; typed against the English file.
const common: typeof en = {
  // ---- Mobile: the text a tab shows until it is built. ----
  comingSoon: 'Kipengele hiki kinakuja hivi karibuni. Kwa sasa tumia ProsERP web.',

  // ---- Copied from web dictionary.organizations.profile.tabslabel
  // (src/dictionaries/sw/organizations/organizations.json). ----
  tabslabel: {
    roles: 'Majukumu',
    users: 'Watumiaji',
    subscriptions: 'Usajili',
  },

  // ---- Mobile: web hardcodes this in English (OrganizationProfileProvider shows it when
  // the organization fails to load and the server sends no message). ----
  loadError: 'Imeshindwa kupakia shirika',
};

export default common;
