import type en from '../../en/organizationProfile/header';

// Swahili for dictionary.organizationProfile.header; typed against the English file.
const header: typeof en = {
  // ---- Copied from web dictionary.organizations.profile.topHeader
  // (src/dictionaries/sw/organizations/organizations.json). ----
  labels: {
    email: 'Barua pepe',
    tin: 'Namba ya Ushuru',
    phone: 'Simu',
  },
  buttons: {
    dashboard: 'Dashibodi',
    load: 'Pakia',
    edit: 'Hariri',
  },
  tooltips: {
    loadOrganization: 'Pakia {organizationName}',
    editOrganization: 'Hariri shirika',
  },
  messages: {
    organizationLoaded: '{organizationName} imepakwa kama shirika linalofanya kazi',
    loadError: 'Imeshindwa kupakia shirika',
    generalError: 'Kuna hitilafu imetokea',
  },

  // ---- Copied from web dictionary.organizations.form.buttons.viewProfile: OrganizationForm's
  // link to the profile, in edit mode. ----
  form: {
    viewProfile: 'Tazama Wasifu wa Shirika',
  },
};

export default header;
