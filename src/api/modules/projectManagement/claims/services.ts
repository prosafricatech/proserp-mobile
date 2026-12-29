import { api } from '../../../client';
import type {
  ApprovalPayload,
  ApprovalUpdatePayload,
  Claim,
  ClaimInvoicePayload,
  ClaimPayload,
  DocumentListParams,
  Message,
  PmPage,
  ProjectListParams,
} from '../types';

// Port of the project payment claim calls of live-repo
// projectManagement/projects/project-services.js (backend URLs, not the BFF paths), including the
// org-wide list behind Project Management > Project Payment Claims.
export const claimsApi = {
  // Web sends { id, keyword, project_id, from, to, page, limit } and the BFF forwards them all.
  // Web: projectClaimsList → /api/projectManagement/project/{id}/projectClaimsList → GET /project-payment-claims/{projectId}.
  async list(projectId: number, params: ProjectListParams) {
    const { data } = await api.get<PmPage<Claim>>(`/project-payment-claims/${projectId}`, {
      params: { id: projectId, project_id: projectId, ...params },
    });
    return data;
  },

  // Every claim of the organization, whatever its status (use documentFiltersToQueryParams for
  // status, cost centers, waiting for and dates).
  // Web: getApprovedProjectPaymentClaims → /api/projectManagement/approvedProjectPaymentClaims → GET /project-payment-claims.
  async approvedList(params: DocumentListParams) {
    const { data } = await api.get<PmPage<Claim>>('/project-payment-claims', { params });
    return data;
  },

  // Web: getClaimDetails → /api/projectManagement/project/{id}/getClaimDetails → GET /project-payment-claims/{id}/details.
  async details(id: number) {
    const { data } = await api.get<Claim>(`/project-payment-claims/${id}/details`);
    return data;
  },

  // Web: addClaim → /api/projectManagement/project/addClaims → POST /project-payment-claims.
  async create(values: ClaimPayload) {
    const { data } = await api.post<Message>('/project-payment-claims', values);
    return data;
  },

  // Web: updateClaim → /api/projectManagement/project/{id}/updateClaim → PUT /project-payment-claims/{id}.
  async update(values: ClaimPayload & { id: number }) {
    const { data } = await api.put<Message>(`/project-payment-claims/${values.id}`, values);
    return data;
  },

  // Web: deleteClaim → /api/projectManagement/project/{id}/deleteClaim → DELETE /project-payment-claims/{id}.
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/project-payment-claims/${id}`);
    return data;
  },

  // Web: withdrawClaim → /api/projectManagement/project/{id}/withdrawClaim → POST /project-payment-claims/{id}/withdraw.
  async withdraw(id: number) {
    const { data } = await api.post<Message>(`/project-payment-claims/${id}/withdraw`);
    return data;
  },

  // The body is optional: due_date, customer_reference and terms_and_instructions when the
  // organization generates a Customer Invoice for the claim (web ProjectClaimInvoiceDialog).
  // Web: invoiceClaim → /api/projectManagement/project/{id}/invoiceClaim → POST /project-payment-claims/{id}/invoice.
  async invoice(id: number, body: ClaimInvoicePayload = {}) {
    const { data } = await api.post<Message>(`/project-payment-claims/${id}/invoice`, body);
    return data;
  },

  // Payload { claim_id, chain_level_id, status, remarks, approval_date }.
  // Web: addProjectPaymentClaimApproval → /api/projectManagement/project/claimApprovals → POST /project-payment-claim-approvals.
  async addApproval(values: ApprovalPayload) {
    const { data } = await api.post<Message>('/project-payment-claim-approvals', values);
    return data;
  },

  // Web: updateProjectPaymentClaimApproval → /api/projectManagement/project/claimApprovals/{id} → PUT /project-payment-claim-approvals/{id}.
  async updateApproval(id: number, values: ApprovalUpdatePayload) {
    const { data } = await api.put<Message>(`/project-payment-claim-approvals/${id}`, values);
    return data;
  },

  // Web: deleteProjectPaymentClaimApproval → /api/projectManagement/project/claimApprovals/{id} → DELETE /project-payment-claim-approvals/{id}.
  async removeApproval(id: number) {
    const { data } = await api.delete<Message>(`/project-payment-claim-approvals/${id}`);
    return data;
  },
};
