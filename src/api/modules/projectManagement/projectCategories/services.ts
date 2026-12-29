import { api } from '../../../client';
import type {
  Message,
  PmPage,
  ProjectCategory,
  ProjectCategoryPayload,
  ProjectListParams,
} from '../types';

// Port of live-repo projectManagement/projectCategories/project-category-services.ts (backend
// URLs, not the BFF paths).
export const projectCategoriesApi = {
  // The BFF rebuilds the query from keyword (default ''), page ('1') and limit ('10') only.
  // Web: getList → /api/projectManagement/projectCategories → GET /project-categories.
  async list({ keyword = '', page = 1, limit = 10 }: ProjectListParams) {
    const { data } = await api.get<PmPage<ProjectCategory>>('/project-categories', {
      params: { keyword, page, limit },
    });
    return data;
  },

  // WEB-QUIRK: web sends no params, so this is the backend's first page, and it keeps `.data`.
  // Web: getAll → /api/projectManagement/projectCategories/all_category → GET /project-categories.
  async all() {
    const { data } = await api.get<PmPage<ProjectCategory>>('/project-categories');
    return data.data;
  },

  // Web: add → /api/projectManagement/projectCategories/add → POST /project-categories.
  async create(values: ProjectCategoryPayload) {
    const { data } = await api.post<Message & { data?: ProjectCategory }>(
      '/project-categories',
      values
    );
    return data;
  },

  // Web: update → /api/projectManagement/projectCategories/{id}/update → PUT /project-categories/{id}.
  async update(values: ProjectCategoryPayload & { id: number }) {
    const { data } = await api.put<Message & { data?: ProjectCategory }>(
      `/project-categories/${values.id}`,
      values
    );
    return data;
  },

  // Web: delete → /api/projectManagement/projectCategories/{id}/delete → DELETE /project-categories/{id}.
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/project-categories/${id}`);
    return data;
  },
};
