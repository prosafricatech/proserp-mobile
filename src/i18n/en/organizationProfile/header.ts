// Organization profile strings: the header (logo, name, contacts, Load / Dashboard, Edit).
// Read as dictionary.organizationProfile.header. Owner: C1 (profile header + Users tab).
// Keep keys aligned with src/i18n/sw/organizationProfile/header.ts.
const header = {
  // ---- Copied from web dictionary.organizations.profile.topHeader
  // (src/dictionaries/en/organizations/organizations.json). ----
  labels: {
    email: 'Email',
    tin: 'TIN',
    phone: 'Phone',
  },
  buttons: {
    dashboard: 'Dashboard',
    load: 'Load',
    edit: 'Edit',
  },
  tooltips: {
    loadOrganization: 'Load {organizationName}',
    editOrganization: 'Edit organization',
  },
  messages: {
    organizationLoaded: '{organizationName} is loaded as active organization',
    loadError: 'Failed to load organization',
    generalError: 'Something went wrong',
  },

  // ---- Copied from web dictionary.organizations.form.buttons.viewProfile: OrganizationForm's
  // link to the profile, in edit mode. ----
  form: {
    viewProfile: 'View Organization Profile',
  },
};

export default header;
