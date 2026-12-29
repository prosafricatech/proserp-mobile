import { api } from '../../../client';

// Port of live-repo orgChart/EmployeeOrgChartProvider.tsx types.
export interface OrgChartNode {
  id: number;
  first_name: string;
  last_name: string;
  manager_id: number | null;
  department_id: number | null;
  department?: { id: number; name: string } | null;
  active_contract?: { designation?: { id: number; title: string } | null } | null;
  children?: OrgChartNode[];
}

export type OrgChartResponse = { data: OrgChartNode[] };

// Web: GET /api/humanResources/employees/org-chart → GET /employees/org-chart.
export const orgChartApi = {
  async get() {
    const { data } = await api.get<OrgChartResponse>('/employees/org-chart');
    return data;
  },
};
