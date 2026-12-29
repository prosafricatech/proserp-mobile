// Port of live-repo production/reports/productionReportsServices.ts (web BFF routes under
// /api/manufacturing/batches): the production output and cost reports. Both BFF routes forward
// the query string unchanged.
//
// Web's two Excel calls (ExportProductionOutputReportToExcel, ExportProductionCostReportToExcel)
// post the report to Next routes that build the workbook there (src/lib/excel/exporters/); they
// never reach the backend. Mobile builds those files on the device (src/lib/excel/exporters/),
// so they have no service functions.

import { api } from '../../../client';
import type {
  ProductionCostReport,
  ProductionCostReportParams,
  ProductionOutputReport,
  ProductionOutputReportParams,
} from '../types';

export const productionReportsApi = {
  // Web sends from and to (ISO) and work_center_id, cost_center_id and product_id only when chosen.
  // (Web's hub imports a cost center picker but never renders it, so it never sends
  // cost_center_id.)
  // Web: getOutputReport → /api/manufacturing/batches/productionOutputReport → GET /production-output-report.
  async outputReport(params: ProductionOutputReportParams) {
    const { data } = await api.get<ProductionOutputReport>('/production-output-report', {
      params,
    });
    return data;
  },

  // The same query as the output report, without the product.
  // Web: getCostReport → /api/manufacturing/batches/productionCostReport → GET /production-cost-report.
  async costReport(params: ProductionCostReportParams) {
    const { data } = await api.get<ProductionCostReport>('/production-cost-report', { params });
    return data;
  },
};
