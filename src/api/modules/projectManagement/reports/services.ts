import { api } from '../../../client';
import type { ProjectStatusReport } from '../types';

// Port of the report calls of live-repo projectManagement/projects/project-services.js. The
// Excel export (web /api/exports/excel/projectStatusReport) runs on web's server; mobile builds
// that workbook on the device with lib/excel, so it has no service call here.
export const projectReportsApi = {
  // Web: getProjectStatusReport → /api/projectManagement/projectStatusReport → GET /project-status-report.
  async projectStatus(params: { as_at: string }) {
    const { data } = await api.get<ProjectStatusReport>('/project-status-report', { params });
    return data;
  },
};
