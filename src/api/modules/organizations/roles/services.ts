// Organization roles, ported from live-repo organizationServices.js and the role calls written
// inline in the profile tabs. Shared by two slices of the organization profile: the Roles tab
// (owner: slice C2) and the Users tab's invite form and Edit Roles dialog (slice C1, which only
// reads `list`). Query keys: orgProfileKeys.roles and orgProfileKeys.permissionOptions.
import { api } from '../../../client';

export type OrganizationPermission = {
  id: number;
  name: string;
};

// Web: OrganizationRoles.tsx `Role` (ChangeUserRoles and InvitationForm read only id and name).
export type OrganizationRole = {
  id: number;
  name: string;
  description?: string | null;
  permissions: OrganizationPermission[];
};

// Web NewRoleForm FormValues: the body of both the new-role and the update calls. role_id is
// null for a new role.
export type OrganizationRolePayload = {
  name: string;
  description?: string;
  organization_id: number | string;
  role_id?: number | null;
};

// Web OrganizationRoles saveRole: the role's full list of permission ids.
export type OrganizationRolePermissionsPayload = {
  role_id: number;
  permission_ids: number[];
};

type MessageResponse = { message?: string };

export const organizationRolesApi = {
  // Web: organizationServices.getRoles, and the same request inline in ChangeUserRoles and
  // InvitationForm → /api/organizations/{id}/roles → GET /organizations/{id}/roles.
  async list(organizationId: number | string) {
    const { data } = await api.get<OrganizationRole[]>(`/organizations/${organizationId}/roles`);
    return data;
  },

  // Web: organizationServices.getPermissionOptions → /api/organizations/{id}/permission_options → GET /organizations/{id}/permission_options.
  async permissionOptions(organizationId: number | string) {
    const { data } = await api.get<OrganizationPermission[]>(
      `/organizations/${organizationId}/permission_options`
    );
    return data;
  },

  // Web: organizationServices.addRole → /api/organizations/{id}/new-role → POST /organizations/{id}/new-role.
  async create(payload: OrganizationRolePayload) {
    const { data } = await api.post<MessageResponse>(
      `/organizations/${payload.organization_id}/new-role`,
      payload
    );
    return data;
  },

  // Web: organizationServices.updateRole → /api/organizations/{id}/roles/{role_id}/update → PUT /organizations/{id}/roles/{role_id}/update.
  async update(payload: OrganizationRolePayload) {
    const { data } = await api.put<MessageResponse>(
      `/organizations/${payload.organization_id}/roles/${payload.role_id}/update`,
      payload
    );
    return data;
  },

  // Web: OrganizationRoles saveRole (inline axios) → /api/organizations/{id}/edit-role → PUT /organizations/{id}/edit-role.
  async savePermissions(
    organizationId: number | string,
    payload: OrganizationRolePermissionsPayload
  ) {
    const { data } = await api.put<MessageResponse>(
      `/organizations/${organizationId}/edit-role`,
      payload
    );
    return data;
  },

  // Web: OrganizationRoles deleteRole (inline axios) → /api/organizations/{id}/delete-role → PUT /organizations/{id}/delete-role.
  async remove(organizationId: number | string, roleId: number) {
    const { data } = await api.put<MessageResponse>(
      `/organizations/${organizationId}/delete-role`,
      { role_id: roleId }
    );
    return data;
  },
};
