import { api } from '../../../client';
import type {
  Message,
  PmPage,
  ProjectTaskDetails,
  ProjectTaskPayload,
  TaskMaterialUsed,
  TimelineActivityPayload,
} from '../types';

// Port of the WBS calls of live-repo projectManagement/projects/project-services.js: timeline
// activities and their tasks (backend URLs, not the BFF paths). The activity tree itself is
// projectsApi.activities. cloneProjectWbsDraft is skipped: its BFF route does not exist.

export type TaskMaterialUsedParams = {
  aggregated?: boolean;
  keyword?: string;
  page?: number;
  limit?: number;
} & Record<string, unknown>;

export const wbsApi = {
  // Web: addTimelineActivity → /api/projectManagement/project/addTimelineActivity → POST /project-activities.
  async createActivity(values: TimelineActivityPayload) {
    const { data } = await api.post<Message>('/project-activities', values);
    return data;
  },

  // Web: updateTimelineActivity → /api/projectManagement/project/{id}/updateTimelineActivity → PUT /project-activities/{id}.
  async updateActivity(values: TimelineActivityPayload & { id: number }) {
    const { data } = await api.put<Message>(`/project-activities/${values.id}`, values);
    return data;
  },

  // Web: deleteTimelineActivity → /api/projectManagement/project/{id}/deleteTimelineActivity → DELETE /project-activities/{id}.
  async removeActivity(id: number) {
    const { data } = await api.delete<Message>(`/project-activities/${id}`);
    return data;
  },

  // Web: addTask → /api/projectManagement/project/addTask → POST /project-tasks.
  async createTask(values: ProjectTaskPayload) {
    const { data } = await api.post<Message>('/project-tasks', values);
    return data;
  },

  // Web: EditTask → /api/projectManagement/project/{id}/EditTask → PUT /project-tasks/{id}.
  async updateTask(values: ProjectTaskPayload & { id: number }) {
    const { data } = await api.put<Message>(`/project-tasks/${values.id}`, values);
    return data;
  },

  // Web: deleteTask → /api/projectManagement/project/{id}/deleteTask → DELETE /project-tasks/{id}.
  async removeTask(id: number) {
    const { data } = await api.delete<Message>(`/project-tasks/${id}`);
    return data;
  },

  // Web: showProjectTaskDetails → /api/projectManagement/project/{id}/showProjectTaskDetails → GET /project-tasks/{id}.
  async taskDetails(id: number) {
    const { data } = await api.get<ProjectTaskDetails>(`/project-tasks/${id}`);
    return data;
  },

  // Web sends { id, aggregated, keyword, page, limit } and the BFF forwards them all.
  // Web: ViewTaskMaterials → /api/projectManagement/project/{id}/getTaskMaterialUsed → GET /project-tasks/{id}/material-used.
  async taskMaterialUsed<T = PmPage<TaskMaterialUsed>>(
    taskId: number,
    params: TaskMaterialUsedParams
  ) {
    const { data } = await api.get<T>(`/project-tasks/${taskId}/material-used`, {
      params: { id: taskId, ...params },
    });
    return data;
  },
};
