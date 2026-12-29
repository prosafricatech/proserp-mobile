// Admin and tools strings: Masters > Access Control Reports (roles and permissions, users
// vs roles, approval chains, their PDFs).
// Read as dictionary.admin.accessControlReports. Owner: A2 (access control reports).
// Keep keys aligned with src/i18n/sw/admin/accessControlReports.ts.
const accessControlReports = {
  // ---- Copied from web dictionary.accessControlReports
  // (src/dictionaries/en/en.json). ----
  title: 'Access Control Reports',
  subtitle:
    'Roles, permissions, users, and approval chains — as configured today. Export to Excel or PDF for audit and compliance review.',
  tabs: {
    rolesPermissions: 'Roles & Permissions',
    usersRoles: 'Users vs Roles',
    approvalChains: 'Approval Chains',
  },
  buttons: {
    exportPdf: 'Export PDF',
  },
  rolesPermissions: {
    role: 'Role',
    description: 'Description',
    category: 'Category',
    permissions: 'Permissions',
    noPermissions: 'No permissions assigned',
  },
  usersRoles: {
    name: 'Name',
    email: 'Email',
    phone: 'Phone',
    roles: 'Roles',
    noRoles: 'No roles assigned',
    showContacts: 'Show contact details',
  },
  approvalChains: {
    processType: 'Process Type',
    costCenter: 'Cost Center',
    department: 'Department',
    status: 'Status',
    levels: 'Levels',
    level: 'Level',
    approverRole: 'Approver Role',
    noLevels: 'No levels configured',
  },
  messages: {
    loadError: 'Could not load the report. Please try again.',
    exportError: 'Could not export the report. Please try again.',
    noPermission: 'You do not have permission to view this page.',
  },

  // ---- Copied from web dictionary.reports.accessControlReports
  // (src/dictionaries/en/reports/operationsReports.json): the PDFs' labels, and "All" (the
  // scope of a chain with no cost center or department). ----
  reports: {
    printedBy: 'Printed By',
    printedOn: 'Printed On',
    scope: 'Scope',
    all: 'All',
    roleDeleted: '(role deleted)',
    processLevel: 'Process / Level',
  },

  // ---- Mobile: text web hardcodes in English. ----
  // permissionCategory.ts: the groups of permissions no module gates.
  categories: {
    core: 'Core',
    other: 'Other',
  },
  // The PDF files' names (web PDFContent fileName).
  fileNames: {
    rolesPermissions: 'Roles and Permissions',
    usersRoles: 'Users and Roles',
    approvalChains: 'Approval Chains',
  },
};

export default accessControlReports;
