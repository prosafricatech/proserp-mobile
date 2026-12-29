import { api } from '../../../client';
import type {
  MaterialIssued,
  MaterialIssuedListRow,
  Message,
  PmPage,
  ProjectListParams,
  Subcontract,
  SubcontractOption,
  SubcontractPayload,
  SubcontractTask,
  SubcontractTaskDetails,
  SubcontractTaskPayload,
} from '../types';

// Port of the subcontract calls of live-repo projectManagement/projects/project-services.js
// (backend URLs, not the BFF paths). Mind the backend's mix: the list and the writes use
// /project-subcontracts, the details, tasks and material issued use /project-subcontract.
// Skipped: addSubContractMaterialIssued and updateSubContractMaterialIssued (no web caller) and
// deleteSubContractMaterialIssued (its BFF route does not exist).

export type MaterialIssuedParams = {
  keyword?: string;
  aggregated?: boolean;
  project_task_ids?: number[];
  page?: number;
  limit?: number;
} & Record<string, unknown>;

export const subcontractsApi = {
  // Web sends { id, keyword, project_id, page, limit } and the BFF forwards them all.
  // Web: getSubcontractsList → /api/projectManagement/project/{id}/getSubcontractsList → GET /project-subcontracts/{projectId}.
  async list(projectId: number, params: ProjectListParams) {
    const { data } = await api.get<PmPage<Subcontract>>(`/project-subcontracts/${projectId}`, {
      params: { id: projectId, project_id: projectId, ...params },
    });
    return data;
  },

  // Web: getSubContractDetails → /api/projectManagement/project/{id}/getSubContractDetails → GET /project-subcontract/{id}.
  async details(id: number) {
    const { data } = await api.get<Subcontract>(`/project-subcontract/${id}`);
    return data;
  },

  // Web: addSubcontract → /api/projectManagement/project/addSubcontract → POST /project-subcontracts.
  async create(values: SubcontractPayload) {
    const { data } = await api.post<Message>('/project-subcontracts', values);
    return data;
  },

  // Web: updateSubcontract → /api/projectManagement/project/{id}/updateSubcontract → PUT /project-subcontracts/{id}.
  async update(values: SubcontractPayload & { id: number }) {
    const { data } = await api.put<Message>(`/project-subcontracts/${values.id}`, values);
    return data;
  },

  // Web: deleteSubContract → /api/projectManagement/project/{id}/deleteSubContract → DELETE /project-subcontracts/{id}.
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/project-subcontracts/${id}`);
    return data;
  },

  // The project's subcontracts, offered when an update records task progress.
  // Web: getSubcontractOptions → /api/projectManagement/project/getSubcontractOptions → GET /project-subcontract-options.
  async options(projectId: number) {
    const { data } = await api.get<SubcontractOption[]>('/project-subcontract-options', {
      params: { project_id: projectId },
    });
    return data;
  },

  // A plain array, not a page.
  // Web: getSubContractTasks → /api/projectManagement/project/{id}/getSubContractTasks → GET /project-subcontract/{id}/tasks.
  async tasks(subcontractId: number) {
    const { data } = await api.get<SubcontractTask[]>(
      `/project-subcontract/${subcontractId}/tasks`
    );
    return data;
  },

  // Web: addSubContractTask → /api/projectManagement/project/addSubContractTask → POST /subcontract-tasks.
  async createTask(values: SubcontractTaskPayload) {
    const { data } = await api.post<Message>('/subcontract-tasks', values);
    return data;
  },

  // Web: updateSubContractTask → /api/projectManagement/project/{id}/updateSubContractTask → PUT /subcontract-tasks/{id}.
  async updateTask(values: SubcontractTaskPayload & { id: number }) {
    const { data } = await api.put<Message>(`/subcontract-tasks/${values.id}`, values);
    return data;
  },

  // Web: deleteSubContractTask → /api/projectManagement/project/{id}/deleteSubContractTask → DELETE /subcontract-tasks/{id}.
  async removeTask(id: number) {
    const { data } = await api.delete<Message>(`/subcontract-tasks/${id}`);
    return data;
  },

  // The certificate form asks for the uncertified quantity on the certificate date.
  // Web: showSubcontractTaskDetails → /api/projectManagement/project/{id}/showSubcontractTaskDetails → GET /project-subcontract-tasks/{id}.
  async taskDetails(id: number, asAt?: string | null) {
    const { data } = await api.get<SubcontractTaskDetails>(`/project-subcontract-tasks/${id}`, {
      params: { as_at: asAt },
    });
    return data;
  },

  // Web sends { id, keyword, subcontract_id, aggregated, project_task_ids, page, limit }; this BFF
  // appends (not sets) each param, so project_task_ids[] keeps every id.
  // Web: getSubContractMaterialIssued → /api/projectManagement/project/{id}/getSubContractMaterialIssued → GET /project-subcontract/{id}/material-used.
  async materialIssued<T = PmPage<MaterialIssuedListRow>>(
    subcontractId: number,
    params: MaterialIssuedParams
  ) {
    const { data } = await api.get<T>(`/project-subcontract/${subcontractId}/material-used`, {
      params: { id: subcontractId, subcontract_id: subcontractId, ...params },
    });
    return data;
  },

  // Web: getSubContractMaterialIssuedDetails → /api/projectManagement/project/{id}/getSubContractMaterialIssuedDetails → GET /subcontractor-material-issued/{id}.
  async materialIssuedDetails(id: number) {
    const { data } = await api.get<MaterialIssued>(`/subcontractor-material-issued/${id}`);
    return data;
  },
};
