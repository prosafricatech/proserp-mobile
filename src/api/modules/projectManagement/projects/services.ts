import { api } from '../../../client';
import type {
  Message,
  PmPage,
  Project,
  ProjectCommitments,
  ProjectDashboardFigures,
  ProjectListParams,
  ProjectPayload,
  ProjectUser,
} from '../types';

// Port of the project calls of live-repo projectManagement/projects/project-services.js
// (backend URLs, not the BFF paths). The other resources live beside this folder: wbs,
// deliverables, updates, subcontracts, certificates, claims and reports. Project budgets are
// budgetsApi.list({ id, cost_center_id }) in api/modules/accounts/budgets.

export const projectsApi = {
  // The BFF rebuilds the query from keyword (default ''), page ('1') and limit ('10') only.
  // Web: getList → /api/projectManagement/project → GET /projects.
  async list({ keyword = '', page = 1, limit = 10 }: ProjectListParams) {
    const { data } = await api.get<PmPage<Project>>('/projects', {
      params: { keyword, page, limit },
    });
    return data;
  },

  // Web: showProject → /api/projectManagement/project/{id}/showProject → GET /projects/{id}.
  async details(id: number) {
    const { data } = await api.get<Project>(`/projects/${id}`);
    return data;
  },

  // Web: addProject → /api/projectManagement/project/addProject → POST /projects.
  async create(values: ProjectPayload) {
    const { data } = await api.post<Message & { data?: Project }>('/projects', values);
    return data;
  },

  // Web: updateProject → /api/projectManagement/project/{id}/updateProject → PUT /projects/{id}.
  async update(values: ProjectPayload & { id: number }) {
    const { data } = await api.put<Message & { data?: Project }>(`/projects/${values.id}`, values);
    return data;
  },

  // Web: deleteProject → /api/projectManagement/project/{id}/deleteProject → DELETE /projects/{id}.
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/projects/${id}`);
    return data;
  },

  // Web: getProjectDashboardFigures → /api/projectManagement/project/{id}/dashboard-figures → GET /projects/{id}/dashboard-figures.
  async dashboardFigures(projectId: number) {
    const { data } = await api.get<ProjectDashboardFigures>(
      `/projects/${projectId}/dashboard-figures`
    );
    return data;
  },

  // Web: getProjectCommitments → /api/projectManagement/project/{id}/commitments → GET /projects/{id}/commitments.
  async commitments(projectId: number) {
    const { data } = await api.get<ProjectCommitments>(`/projects/${projectId}/commitments`);
    return data;
  },

  // The raw activity tree (TimelineActivity[]). The budget form and the project profile share
  // its cache under projectTimelineActivitiesKey.
  // Web: showProjectTimelineActivities → /api/projectManagement/project/{id}/showProjectTimelineActivities → GET /projects/{id}/activities.
  async activities<T = Record<string, unknown>>(projectId: number) {
    const { data } = await api.get<T>(`/projects/${projectId}/activities`);
    return data;
  },

  // Web sends { id, keyword, project_id, from, to, page, limit } and the BFF forwards them all.
  // Web: projectUsersList → /api/projectManagement/project/{id}/projectUsersList → GET /projects/{id}/users.
  async users(projectId: number, params: ProjectListParams) {
    const { data } = await api.get<PmPage<ProjectUser>>(`/projects/${projectId}/users`, {
      params: { id: projectId, project_id: projectId, ...params },
    });
    return data;
  },
};
