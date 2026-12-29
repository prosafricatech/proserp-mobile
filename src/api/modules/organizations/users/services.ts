// Port of the user calls in live-repo src/components/organizations/organizationServices.js that
// the organization profile's Users tab makes: the organization's users, the invitation queue
// (look up a user to invite, send the invitations), a user's roles, detaching a user and leaving
// the organization. Query key: orgProfileKeys.users.list (the roles come from
// ../roles/services.ts, key orgProfileKeys.roles).
import { isAxiosError } from 'axios';
import { api } from '../../../client';
import type { ProsRqPage, ProsRqPageRequest } from '../../../../components/list/ProsRqList/types';

// Web: the User rows UserListItem and UserDetail read.
export type OrganizationProfileUser = {
  id: number | string;
  name: string;
  email: string;
  phone?: string | null;
  photo_path?: string | null;
  status?: 'active' | 'invited' | 'suspended' | string | null;
  organization_roles?: { id: number | string; name: string }[];
};

// Web: GET …/user_to_invite answers { user }.
export type UserToInvite = {
  id: number | string;
  name: string;
  email: string;
  [key: string]: unknown;
};

// Web InvitationQueue: what each queued invitee sends.
export type InvitationPayload = {
  id: number | string;
  selectedRoles: (number | string)[];
};

type UsersResponse = {
  data: OrganizationProfileUser[];
  total?: number;
  current_page?: number;
  last_page?: number;
};

// Why userToInvite failed: 404 means no user has that email (web queues it unregistered), 400
// means the user is already a member or invited. Keeps the HTTP details out of the form.
export const userToInviteFailure = (error: unknown): 'notFound' | 'alreadyMember' | 'other' => {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  if (status === 404) return 'notFound';
  if (status === 400) return 'alreadyMember';
  return 'other';
};

export const organizationUsersApi = {
  // Web: getUsers (UsersList, JumboRqList countKey "total", dataKey "data", 10 a page) →
  // /api/organizations/{id}/profileUsers → GET /organizations/{id}/users/?keyword&page&limit.
  async list(
    organizationId: number | string,
    { keyword, page, limit }: ProsRqPageRequest<Record<string, never>>
  ): Promise<ProsRqPage<OrganizationProfileUser>> {
    const { data } = await api.get<UsersResponse>(`/organizations/${organizationId}/users/`, {
      params: { keyword, page, limit },
    });
    // Web pages by `total`; the list reads current_page / last_page.
    const lastPage = data.last_page ?? Math.max(1, Math.ceil(Number(data.total ?? 0) / limit));
    return {
      data: data.data ?? [],
      current_page: data.current_page ?? page,
      last_page: lastPage,
    };
  },

  // Web: addInvitee (InvitationForm) → /api/organizations/{id}/user_to_invite?email →
  // GET /organizations/{id}/user_to_invite?email. 404: no user has that email; 400: already a
  // member or invited.
  async userToInvite(organizationId: number | string, email: string) {
    const { data } = await api.get<{ user: UserToInvite }>(
      `/organizations/${organizationId}/user_to_invite`,
      { params: { email } }
    );
    return data.user;
  },

  // Web: inviteUsers (InvitationQueue) → /api/organizations/{id}/invite_users →
  // POST /organizations/{id}/invite_users { invitees }.
  async invite(organizationId: number | string, invitees: InvitationPayload[]) {
    const { data } = await api.post<{ message?: string }>(
      `/organizations/${organizationId}/invite_users`,
      { invitees }
    );
    return data;
  },

  // Web: saveUserRoles (ChangeUserRoles) → /api/organizations/{id}/edit-user-roles →
  // PUT /organizations/{id}/edit-user-roles { user_id, role_ids }.
  async saveRoles(
    organizationId: number | string,
    userId: number | string,
    roleIds: (number | string)[]
  ) {
    const { data } = await api.put<{ message?: string }>(
      `/organizations/${organizationId}/edit-user-roles`,
      { user_id: userId, role_ids: roleIds }
    );
    return data;
  },

  // Web: userDetachAction (UserListItem) → /api/organizations/{id}/detach-user →
  // PUT /organizations/{id}/detach-user { action: 'detach', user_id }.
  async detach(organizationId: number | string, userId: number | string) {
    const { data } = await api.put<{ message?: string }>(
      `/organizations/${organizationId}/detach-user`,
      { action: 'detach', user_id: userId }
    );
    return data;
  },

  // Web: userLeaveAction (UserListItem) → /api/organizations/{id}/detach-user →
  // PUT /organizations/{id}/detach-user { action: 'leave', user_id }.
  async leave(organizationId: number | string, userId: number | string) {
    const { data } = await api.put<{ message?: string }>(
      `/organizations/${organizationId}/detach-user`,
      { action: 'leave', user_id: userId }
    );
    return data;
  },
};
