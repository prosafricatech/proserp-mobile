import type en from '../../en/admin/accessControlReports';

// Swahili for dictionary.admin.accessControlReports; typed against the English file.
const accessControlReports: typeof en = {
  // ---- Copied from web dictionary.accessControlReports
  // (src/dictionaries/sw/sw.json). ----
  title: 'Ripoti za Udhibiti wa Ufikiaji',
  subtitle:
    'Majukumu, ruhusa, watumiaji, na minyororo ya uidhinishaji — kama ilivyosanidiwa leo. Hamisha kwa Excel au PDF kwa ukaguzi.',
  tabs: {
    rolesPermissions: 'Majukumu na Ruhusa',
    usersRoles: 'Watumiaji dhidi ya Majukumu',
    approvalChains: 'Minyororo ya Uidhinishaji',
  },
  buttons: {
    exportPdf: 'Hamisha PDF',
  },
  rolesPermissions: {
    role: 'Jukumu',
    description: 'Maelezo',
    category: 'Jamii',
    permissions: 'Ruhusa',
    noPermissions: 'Hakuna ruhusa zilizowekwa',
  },
  usersRoles: {
    name: 'Jina',
    email: 'Barua Pepe',
    phone: 'Simu',
    roles: 'Majukumu',
    noRoles: 'Hakuna majukumu yaliyowekwa',
    showContacts: 'Onyesha mawasiliano',
  },
  approvalChains: {
    processType: 'Aina ya Mchakato',
    costCenter: 'Kituo cha Gharama',
    department: 'Idara',
    status: 'Hali',
    levels: 'Ngazi',
    level: 'Ngazi',
    approverRole: 'Jukumu la Muidhinishaji',
    noLevels: 'Hakuna ngazi zilizosanidiwa',
  },
  messages: {
    loadError: 'Imeshindwa kupakia ripoti. Tafadhali jaribu tena.',
    exportError: 'Imeshindwa kuhamisha ripoti. Tafadhali jaribu tena.',
    noPermission: 'Huna ruhusa ya kuona ukurasa huu.',
  },

  // ---- Copied from web dictionary.reports.accessControlReports
  // (src/dictionaries/sw/reports/operationsReports.json). ----
  reports: {
    printedBy: 'Imechapishwa Na',
    printedOn: 'Imechapishwa Tarehe',
    scope: 'Wigo',
    all: 'Zote',
    roleDeleted: '(jukumu limefutwa)',
    processLevel: 'Mchakato / Ngazi',
  },

  // ---- Mobile: text web hardcodes in English. ----
  categories: {
    core: 'Msingi',
    other: 'Nyingine',
  },
  fileNames: {
    rolesPermissions: 'Majukumu na Ruhusa',
    usersRoles: 'Watumiaji na Majukumu',
    approvalChains: 'Minyororo ya Uidhinishaji',
  },
};

export default accessControlReports;
