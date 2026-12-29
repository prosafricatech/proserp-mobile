// Organization profile strings: the Roles tab (new role, edit, delete, permissions).
// Read as dictionary.organizationProfile.roles. Owner: C2 (Roles tab).
// Keep keys aligned with src/i18n/sw/organizationProfile/roles.ts.
const roles = {
  // ---- Copied from web dictionary.organizations.profile.rolesTab
  // (src/dictionaries/en/organizations/organizations.json). ----
  newRoleForm: {
    labels: {
      name: 'Name',
      description: 'Description',
    },
    validation: {
      nameRequired: 'Role name required',
    },
    buttons: {
      add: 'Add',
      edit: 'Edit Role',
      update: 'Update',
      cancel: 'Cancel',
    },
    messages: {
      success: 'Role added successfully',
      error: 'Error adding role',
    },
  },
  roleManagement: {
    search: 'Search',
    selectAll: 'Select All',
    buttons: {
      delete: 'Delete',
      save: 'Save',
      confirmDelete: {
        title: 'Delete {roleName} role?',
        content: "All users with this role won't have it anymore",
      },
    },
    messages: {
      deleteSuccess: 'Role deleted successfully',
      deleteError: 'Error deleting role',
      updateSuccess: 'Role permissions updated successfully',
      updateError: 'Error updating role permissions',
      noChanges: 'No changes made to permissions',
    },
  },

  // ---- Web hardcodes these in English (OrganizationRoles.tsx). ----
  updateRoleMessages: {
    success: 'Role updated successfully',
    error: 'Error updating role',
  },
  permissionGroups: {
    shared: 'Shared / Organization',
    uncategorized: 'Uncategorized',
  },

  // ---- Mobile: the permissions dialog and the role card's controls. ----
  mobile: {
    permissions: 'Permissions',
    openPermissions: 'Open the permissions of {roleName}',
    editRole: 'Edit the {roleName} role',
    deleteRole: 'Delete the {roleName} role',
    close: 'Close',
    noMatches: 'No permissions match your search',
    selectedCount: '{selected} of {total} selected',
  },
};

export default roles;
