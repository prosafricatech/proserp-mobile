import { api } from '../../../client';
import type {
  Message,
  PmPage,
  ProjectListParams,
  ProjectUpdate,
  ProjectUpdateMutationResponse,
  ProjectUpdatePayload,
} from '../types';

// Port of the project update calls of live-repo projectManagement/projects/project-services.js
// (backend URLs, not the BFF paths). The subcontract picker of the task progress form is
// subcontractsApi.options.
export const updatesApi = {
  // Web sends { id, keyword, project_id, from, to, page, limit } and the BFF forwards them all.
  // Web: projectUpdatesList → /api/projectManagement/project/{id}/projectUpdatesList → GET /projects/{id}/updates.
  async list(projectId: number, params: ProjectListParams) {
    const { data } = await api.get<PmPage<ProjectUpdate>>(`/projects/${projectId}/updates`, {
      params: { id: projectId, project_id: projectId, ...params },
    });
    return data;
  },

  // Web: projectUpdateDetails → /api/projectManagement/project/{id}/projectUpdateDetails → GET /project-updates/{id}.
  async details(id: number) {
    const { data } = await api.get<ProjectUpdate>(`/project-updates/${id}`);
    return data;
  },

  // Web: addProjectUpdates → /api/projectManagement/project/addProjectUpdates → POST /project-updates.
  async create(values: ProjectUpdatePayload) {
    const { data } = await api.post<ProjectUpdateMutationResponse>('/project-updates', values);
    return data;
  },

  // Web: updateProjectUpdates → /api/projectManagement/project/{id}/updateProjectUpdates → PUT /project-updates/{id}.
  async update(values: ProjectUpdatePayload & { id: number }) {
    const { data } = await api.put<ProjectUpdateMutationResponse>(
      `/project-updates/${values.id}`,
      values
    );
    return data;
  },

  // Web: deleteUpdate → /api/projectManagement/project/{id}/deleteUpdate → DELETE /project-updates/{id}.
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/project-updates/${id}`);
    return data;
  },
};
