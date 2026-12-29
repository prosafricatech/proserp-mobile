// Port of reportServices in live-repo bioProduction/bio-production-services.js. The BFF
// (api/bioProduction/reports/[report]/route.ts) forwards GET with the query unchanged, and for
// Excel adds `export: 'excel'` to the posted filters and passes the backend's xlsx bytes back.

import { api } from '../../../client';
import type { BioReportId, ReportFilters, ReportTable } from '../types';

const path = '/bio-production/reports';

export const bioReportsApi = {
  // Every report answers one shape (title, filters, columns, rows, totals, notes).
  // Web: reportServices.get → /api/bioProduction/reports/{report} → GET /bio-production/reports/{report}.
  async get(report: BioReportId, filters: Partial<ReportFilters>) {
    const { data } = await api.get<ReportTable>(`${path}/${report}`, { params: filters });
    return data;
  },

  // The xlsx the backend builds; the screen shares it with shareExcel (src/lib/files/share.ts).
  // Web: reportServices.excel → /api/bioProduction/reports/{report} (POST, adds export: 'excel') → POST /bio-production/reports/{report}.
  async excel(report: BioReportId, filters: Partial<ReportFilters>) {
    const { data } = await api.post<ArrayBuffer>(
      `${path}/${report}`,
      { ...filters, export: 'excel' },
      { responseType: 'arraybuffer' }
    );
    return data;
  },
};
