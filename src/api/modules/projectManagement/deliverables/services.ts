import { api } from '../../../client';
import { appendFile, type PickedFile } from '../../../upload';
import type {
  DeliverableDetails,
  DeliverableGroup,
  DeliverableGroupPayload,
  DeliverablePayload,
  DeliverablesImportResult,
  Message,
  UncertifiedQuantity,
} from '../types';

// Port of the deliverable calls of live-repo projectManagement/projects/project-services.js:
// deliverable groups, deliverables and the Excel bulk import (backend URLs, not the BFF paths).
export const deliverablesApi = {
  // The raw group tree (DeliverableGroup[]), each group with its deliverables and children.
  // Web: showDeliverablesAndGroups → /api/projectManagement/project/{id}/showDeliverablesAndGroups → GET /projects/{id}/deliverables.
  async groups(projectId: number) {
    const { data } = await api.get<DeliverableGroup[]>(`/projects/${projectId}/deliverables`);
    return data;
  },

  // Web: addDeliverableGroup → /api/projectManagement/project/addDeliverableGroup → POST /project-deliverable-groups.
  async createGroup(values: DeliverableGroupPayload) {
    const { data } = await api.post<Message>('/project-deliverable-groups', values);
    return data;
  },

  // Web: updateDeliverableGroup → /api/projectManagement/project/{id}/updateDeliverableGroup → PUT /project-deliverable-groups/{id}.
  async updateGroup(values: DeliverableGroupPayload & { id: number }) {
    const { data } = await api.put<Message>(`/project-deliverable-groups/${values.id}`, values);
    return data;
  },

  // Web: deleteDeliverableGroup → /api/projectManagement/project/{id}/deleteDeliverableGroup → DELETE /project-deliverable-groups/{id}.
  async removeGroup(id: number) {
    const { data } = await api.delete<Message>(`/project-deliverable-groups/${id}`);
    return data;
  },

  // Web: addDeliverables → /api/projectManagement/project/addDeliverables → POST /project-deliverables.
  async create(values: DeliverablePayload) {
    const { data } = await api.post<Message>('/project-deliverables', values);
    return data;
  },

  // Web: updateDeliverables → /api/projectManagement/project/{id}/updateDeliverables → PUT /project-deliverables/{id}.
  async update(values: DeliverablePayload & { id: number }) {
    const { data } = await api.put<Message>(`/project-deliverables/${values.id}`, values);
    return data;
  },

  // Web: deleteDeliverable → /api/projectManagement/project/{id}/deleteDeliverable → DELETE /project-deliverables/{id}.
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/project-deliverables/${id}`);
    return data;
  },

  // Web: showDeliverableDetails → /api/projectManagement/project/{id}/showDeliverableDetails → GET /project-deliverables/{id}.
  async details(id: number) {
    const { data } = await api.get<DeliverableDetails>(`/project-deliverables/${id}`);
    return data;
  },

  // The claim form asks how much of a deliverable is still uncertified on the claim date.
  // Web: showDelUncertifiedQTY → /api/projectManagement/project/{id}/showDelUncertifiedQTY → GET /project-deliverables/{id}/uncertified-quantity.
  async uncertifiedQuantity(id: number, asAt: string) {
    const { data } = await api.get<UncertifiedQuantity>(
      `/project-deliverables/${id}/uncertified-quantity`,
      { params: { as_at: asAt } }
    );
    return data;
  },

  // The backend builds the workbook; share it with lib/files/share.
  // Web: downloadDeliverablesExcelTemplate → /api/projectManagement/project/downloadDeliverablesExcelTemplate → POST /project-deliverables/excel-template.
  async excelTemplate(projectId: number) {
    const { data } = await api.post<ArrayBuffer>(
      '/project-deliverables/excel-template',
      { project_id: projectId },
      {
        headers: {
          Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        },
        responseType: 'arraybuffer',
      }
    );
    return data;
  },

  // Multipart: project_id and deliverables_excel (web DeliverablesBulkImport).
  // Web: importDeliverablesExcel → /api/projectManagement/project/importDeliverablesExcel → POST /project-deliverables/import-excel.
  async importExcel({ projectId, file }: { projectId: number; file: PickedFile }) {
    const form = new FormData();
    form.append('project_id', String(projectId));
    appendFile(form, 'deliverables_excel', file);
    const { data } = await api.post<DeliverablesImportResult>(
      '/project-deliverables/import-excel',
      form
    );
    return data;
  },
};
