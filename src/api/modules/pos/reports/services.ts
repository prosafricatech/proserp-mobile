import { api } from '../../../client';
import type {
  DebtorsDailyBalancesParams,
  DebtorsDailyBalancesReport,
  ProductSalesReportData,
  ProductSalesReportParams,
  SalesManifestData,
  SalesManifestExcelFilters,
  SalesManifestParams,
  SalesPerformanceData,
  SalesPerformanceParams,
  TopProductRow,
  TopProductsParams,
} from './types';

// Port of the report functions in live-repo pos/pos-services.js. Web calls the Next BFF routes
// under src/app/api/pos/**; these call the backend URLs those routes forward to. The Excel
// exports that web builds inside Next routes (src/app/api/exports/excel/**) run on the device
// instead (src/lib/excel/exporters/pos*.ts).

// WEB-QUIRK: the salesManifest and salesPerformance BFF routes copy the query with
// searchParams.set(), so of a repeated key (stakeholder_ids[]=1&stakeholder_ids[]=2) only the
// last value reaches the backend. Send that same last value so the reports match web.
function lastValueOfEachList<T extends object>(params: T): T {
  return Object.fromEntries(
    Object.entries(params).map(([key, value]) => [
      key,
      Array.isArray(value) && value.length > 1 ? value.slice(-1) : value,
    ])
  ) as T;
}

export const posReportsApi = {
  // Web: salesManifest → /api/pos/counter/salesManifest → GET /pos/sales-manifest.
  async salesManifest(params: SalesManifestParams) {
    const { data } = await api.get<SalesManifestData>('/pos/sales-manifest', {
      params: lastValueOfEachList(params),
    });
    return data;
  },

  // The backend builds the workbook.
  // Web: downloadExcelTemplate → /api/pos/sales-manifest-excel → POST /pos/sales-manifest-excel.
  async salesManifestExcel(filters: SalesManifestExcelFilters) {
    const { data } = await api.post<ArrayBuffer>('/pos/sales-manifest-excel', filters, {
      responseType: 'arraybuffer',
    });
    return data;
  },

  // Web: salesPerformance → /api/pos/counter/salesPerformance → GET /pos/sales-performance.
  async salesPerformance(params: SalesPerformanceParams) {
    const { data } = await api.get<SalesPerformanceData>('/pos/sales-performance', {
      params: lastValueOfEachList(params),
    });
    return data;
  },

  // Web: productSalesReport → /api/pos/counter/productSalesReport → GET /pos/product-sales-report.
  async productSalesReport(params: ProductSalesReportParams) {
    const { data } = await api.get<ProductSalesReportData>('/pos/product-sales-report', {
      params,
    });
    return data;
  },

  // Web: debtorsDailyBalances → /api/pos/debtorsDailyBalances → GET /pos/debtors-daily-balances.
  async debtorsDailyBalances(params: DebtorsDailyBalancesParams) {
    const { data } = await api.get<DebtorsDailyBalancesReport>('/pos/debtors-daily-balances', {
      params,
    });
    return data;
  },

  // Web: productSales → /api/pos/counter/productSales → GET /product-sales (Top Products report).
  async productSales(params: TopProductsParams) {
    const { data } = await api.get<unknown>('/product-sales', { params });
    // Web TopProductsReport query: numbers may arrive as strings.
    return (Array.isArray(data) ? data : []).map((row: any): TopProductRow => ({
      ...row,
      unit_symbol: row.unit_symbol ?? '',
      quantity: Number(row.quantity ?? 0),
      revenue: Number(row.revenue ?? 0),
      cogs: Number(row.cogs ?? 0),
      profit: Number(row.profit ?? 0),
    }));
  },
};
