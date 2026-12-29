// Port of live-repo invitations/invitationsServices.js (the list) and of the respond request
// invitations/InvitationListItem.tsx sends inline (web BFF group /api/invitations).

import type { Organization } from '../../../auth/types';
import { api } from '../../client';

/** An invitation, as web renders it: the inviting organization. */
export type Invitation = Organization & {
  status?: string | null;
};

type InvitationsResponse = {
  invitations?: {
    data?: Invitation[];
    total?: number;
    current_page?: number;
    last_page?: number;
    next_page_url?: string | null;
  };
};

export type InvitationsListParams = {
  page: number;
  limit: number;
  keyword: string;
};

export const invitationsApi = {
  // The list's page adapter: the backend nests its paginator under `invitations` (web
  // JumboRqList dataKey 'invitations.data', countKey 'invitations.total'), so this returns that
  // paginator in the page shape the list reads, with the page numbers worked out from the total
  // when they are missing.
  // Web: invitationsServices.getList → /api/invitations → GET /invitations.
  async list({ page, limit, keyword }: InvitationsListParams) {
    const { data } = await api.get<InvitationsResponse>('/invitations', {
      // WEB-QUIRK: web always sends an `id` param, empty because the page has no id segment.
      params: { id: '', keyword, page, limit },
    });
    const paginator = data?.invitations;

    return {
      data: paginator?.data ?? [],
      current_page: paginator?.current_page ?? page,
      last_page:
        paginator?.last_page ??
        (paginator?.total != null ? Math.max(1, Math.ceil(paginator.total / limit)) : undefined),
      next_page_url: paginator?.next_page_url,
    };
  },

  // Accept (true) or decline (false) the invitation of an organization.
  // Web: respondToInvitation (InvitationListItem) → PUT /api/invitations/{id}/respond → PUT /invitations/{id}.
  async respond(organizationId: number | string, response: boolean) {
    const { data } = await api.put<{ message?: string }>(`/invitations/${organizationId}`, {
      response,
    });
    return data;
  },
};
