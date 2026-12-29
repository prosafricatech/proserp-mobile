// Organization profile strings the profile shell and its tabs share.
// Read as dictionary.organizationProfile.common. Owner: scaffold (S0); ask the coordinator
// to change it.
// Keep keys aligned with src/i18n/sw/organizationProfile/common.ts.
const common = {
  // ---- Mobile: the text a tab shows until it is built. ----
  comingSoon: 'This feature is coming soon. Until then, use ProsERP web.',

  // ---- Copied from web dictionary.organizations.profile.tabslabel
  // (src/dictionaries/en/organizations/organizations.json). ----
  tabslabel: {
    roles: 'Roles',
    users: 'Users',
    subscriptions: 'Subscriptions',
  },

  // ---- Mobile: web hardcodes this in English (OrganizationProfileProvider shows it when
  // the organization fails to load and the server sends no message). ----
  loadError: 'Failed to load organization',
};

export default common;
