import { api } from '../../../client';
import type {
  ApprovalPayload,
  ApprovalUpdatePayload,
  Certificate,
  CertificateInvoicePayload,
  CertificatePayload,
  DocumentListParams,
  Message,
  PmPage,
  ProjectListParams,
} from '../types';

// Port of the subcontract certificate calls of live-repo
// projectManagement/projects/project-services.js (backend URLs, not the BFF paths), including the
// org-wide list behind Project Management > Subcontract Certificates.
export const certificatesApi = {
  // Web sends { id, keyword, subcontract_id, aggregated: false, page, limit } and the BFF
  // forwards them all.
  // Web: getCertificates → /api/projectManagement/project/{id}/getCertificates → GET /project-subcontracts/{subcontractId}/certificates.
  async list(subcontractId: number, params: ProjectListParams) {
    const { data } = await api.get<PmPage<Certificate>>(
      `/project-subcontracts/${subcontractId}/certificates`,
      { params: { id: subcontractId, subcontract_id: subcontractId, aggregated: false, ...params } }
    );
    return data;
  },

  // Every certificate of the organization, whatever its status (use
  // documentFiltersToQueryParams for status, cost centers, waiting for and dates).
  // Web: getApprovedSubcontractCertificates → /api/projectManagement/approvedSubcontractCertificates → GET /project-subcontract-certificates.
  async approvedList(params: DocumentListParams) {
    const { data } = await api.get<PmPage<Certificate>>('/project-subcontract-certificates', {
      params,
    });
    return data;
  },

  // Web: getCertificateDetails → /api/projectManagement/project/{id}/getCertificateDetails → GET /project-subcontract-certificates/{id}.
  async details(id: number) {
    const { data } = await api.get<Certificate>(`/project-subcontract-certificates/${id}`);
    return data;
  },

  // Web: addCertificates → /api/projectManagement/project/addCertificates → POST /project-subcontract-certificates.
  async create(values: CertificatePayload) {
    const { data } = await api.post<Message>('/project-subcontract-certificates', values);
    return data;
  },

  // Web: updateCertificates → /api/projectManagement/project/{id}/updateCertificates → PUT /project-subcontract-certificates/{id}.
  async update(values: CertificatePayload & { id: number }) {
    const { data } = await api.put<Message>(
      `/project-subcontract-certificates/${values.id}`,
      values
    );
    return data;
  },

  // Web: deleteCertificate → /api/projectManagement/project/{id}/deleteCertificate → DELETE /project-subcontract-certificates/{id}.
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/project-subcontract-certificates/${id}`);
    return data;
  },

  // Web: withdrawCertificate → /api/projectManagement/project/{id}/withdrawCertificate → POST /project-subcontract-certificates/{id}/withdraw.
  async withdraw(id: number) {
    const { data } = await api.post<Message>(`/project-subcontract-certificates/${id}/withdraw`);
    return data;
  },

  // The body is optional: due_date and supplier_reference when the organization generates a
  // Supplier Bill for the certificate (web CertificateInvoiceDialog); empty fields stay out.
  // Web: invoiceCertificate → /api/projectManagement/project/{id}/invoiceCertificate → POST /project-subcontract-certificates/{id}/invoice.
  async invoice(id: number, body: CertificateInvoicePayload = {}) {
    const { data } = await api.post<Message>(
      `/project-subcontract-certificates/${id}/invoice`,
      body
    );
    return data;
  },

  // Payload { certificate_id, chain_level_id, status, remarks, approval_date }.
  // Web: addSubcontractCertificateApproval → /api/projectManagement/project/certificateApprovals → POST /project-subcontract-certificate-approvals.
  async addApproval(values: ApprovalPayload) {
    const { data } = await api.post<Message>('/project-subcontract-certificate-approvals', values);
    return data;
  },

  // Web: updateSubcontractCertificateApproval → /api/projectManagement/project/certificateApprovals/{id} → PUT /project-subcontract-certificate-approvals/{id}.
  async updateApproval(id: number, values: ApprovalUpdatePayload) {
    const { data } = await api.put<Message>(
      `/project-subcontract-certificate-approvals/${id}`,
      values
    );
    return data;
  },

  // Web: deleteSubcontractCertificateApproval → /api/projectManagement/project/certificateApprovals/{id} → DELETE /project-subcontract-certificate-approvals/{id}.
  async removeApproval(id: number) {
    const { data } = await api.delete<Message>(`/project-subcontract-certificate-approvals/${id}`);
    return data;
  },
};
