import { api } from '../../../client';
import type {
  BalanceSheetData,
  BalanceSheetParams,
  CashierReportItem,
  CashierReportParams,
  IncomeStatementData,
  IncomeStatementParams,
  SalesAndCashSummaryData,
  SalesAndCashSummaryParams,
  TrialBalanceData,
  TrialBalanceExcelParams,
  TrialBalanceGroupedData,
  TrialBalanceParams,
} from './types';

// Port of live-repo accounts/reports/financial-reports-services.js (the POS reports and the
// Accounts reports). Web calls the Next BFF routes under src/app/api/financialReports/**; these
// call the backend URLs those routes forward to. The dashboard figures live in dashboardApi.

export const financialReportsApi = {
  // Web: fetchCashierReport → /api/financialReports/fetchCashierReport → GET /cashier-report.
  async cashierReport(params: CashierReportParams) {
    const { data } = await api.get<CashierReportItem[]>('/cashier-report', { params });
    return data;
  },

  // The backend builds the workbook.
  // Web: downloadExcelCashierReport → /api/financialReports/downloadExcelCashierReport → POST /cashier-report.
  async cashierReportExcel(filters: CashierReportParams) {
    const { data } = await api.post<ArrayBuffer>('/cashier-report', filters, {
      responseType: 'arraybuffer',
    });
    return data;
  },

  // Web: fetchSalesAndCashSummary → /api/financialReports/fetchSalesAndCashSummary → GET /pos/sales-and-cash-summary.
  async salesAndCashSummary(params: SalesAndCashSummaryParams) {
    const { data } = await api.get<SalesAndCashSummaryData>('/pos/sales-and-cash-summary', {
      params,
    });
    return data;
  },

  // The backend builds the workbook.
  // Web: downloadExcelSalesAndCashSummary → /api/financialReports/downloadExcelSalesAndCashSummary → POST /pos/sales-and-cash-summary-excel.
  async salesAndCashSummaryExcel(
    filters: SalesAndCashSummaryParams & { separate_credit_sales: boolean }
  ) {
    const { data } = await api.post<ArrayBuffer>('/pos/sales-and-cash-summary-excel', filters, {
      responseType: 'arraybuffer',
    });
    return data;
  },

  // ---- Accounts > Reports. Response types live in ./types where a report slice added them;
  // the others take the type as T. ----
  // Web's BFF exporters (/api/exports/excel/*) run on the server; mobile builds those workbooks
  // on the device with src/lib/excel, so they have no service call here.

  // Web: incomeStatement → /api/financialReports/incomeStatement → GET /income-statement-v2 (from, to, cost_center_ids, aggregate_by).
  async incomeStatement<T = IncomeStatementData>(
    params: IncomeStatementParams | Record<string, unknown>
  ) {
    const { data } = await api.get<T>('/income-statement-v2', { params });
    return data;
  },

  // Web: zReport → /api/financialReports/zReport → GET /tra-z-report.
  async zReport<T = unknown>(params: Record<string, unknown>) {
    const { data } = await api.get<T>('/tra-z-report', { params });
    return data;
  },

  // Web: trialBalance → /api/financialReports/trialBalance → GET /trial-balance.
  async trialBalance<T = TrialBalanceData>(params: TrialBalanceParams | Record<string, unknown>) {
    const { data } = await api.get<T>('/trial-balance', { params });
    return data;
  },

  // Web: trialBalanceGrouped → /api/financialReports/trialBalanceGrouped → GET /trial-balance-grouped.
  async trialBalanceGrouped<T = TrialBalanceGroupedData>(
    params: TrialBalanceParams | Record<string, unknown>
  ) {
    const { data } = await api.get<T>('/trial-balance-grouped', { params });
    return data;
  },

  // The backend builds the workbook.
  // Web: downloadExcelTrialBalance → /api/financialReports/downloadExcelTrialBalance → POST /trial-balance.
  async trialBalanceExcel(params: TrialBalanceExcelParams | Record<string, unknown>) {
    const { data } = await api.post<ArrayBuffer>('/trial-balance', params, {
      responseType: 'arraybuffer',
    });
    return data;
  },

  // The backend builds the workbook.
  // Web: downloadExcelTrialBalanceGrouped → /api/financialReports/downloadExcelTrialBalanceGrouped → POST /trial-balance-grouped.
  async trialBalanceGroupedExcel(params: TrialBalanceExcelParams | Record<string, unknown>) {
    const { data } = await api.post<ArrayBuffer>('/trial-balance-grouped', params, {
      responseType: 'arraybuffer',
    });
    return data;
  },

  // Web: cashFlow → /api/financialReports/cashFlow → GET /cash-flow.
  async cashFlow<T = unknown>(params: Record<string, unknown>) {
    const { data } = await api.get<T>('/cash-flow', { params });
    return data;
  },

  // The backend builds the workbook.
  // Web: downloadExcelCashFlow → /api/financialReports/downloadExcelCashFlow → POST /cash-flow.
  async cashFlowExcel(params: Record<string, unknown>) {
    const { data } = await api.post<ArrayBuffer>('/cash-flow', params, {
      responseType: 'arraybuffer',
    });
    return data;
  },

  // Web: balanceSheet → /api/financialReports/balanceSheet → GET /balance-sheet (from, to, display_as).
  async balanceSheet<T = BalanceSheetData>(params: BalanceSheetParams | Record<string, unknown>) {
    const { data } = await api.get<T>('/balance-sheet', { params });
    return data;
  },

  // Web asks the same route with display_as=excel and receives the workbook.
  // Web: balanceSheet (display_as=excel) → /api/financialReports/balanceSheet → GET /balance-sheet.
  async balanceSheetExcel(
    params: Omit<BalanceSheetParams, 'display_as'> | Record<string, unknown>
  ) {
    const { data } = await api.get<ArrayBuffer>('/balance-sheet', {
      params: { ...params, display_as: 'excel' },
      responseType: 'arraybuffer',
    });
    return data;
  },

  // Web: debtors → /api/financialReports/debtors → GET /debtors-report.
  async debtors<T = unknown>(params: Record<string, unknown>) {
    const { data } = await api.get<T>('/debtors-report', { params });
    return data;
  },

  // Web: creditors → /api/financialReports/creditors → GET /creditors-report.
  async creditors<T = unknown>(params: Record<string, unknown>) {
    const { data } = await api.get<T>('/creditors-report', { params });
    return data;
  },

  // Web: apArAging → /api/financialReports/apArAging → GET /ap-ar-aging-report.
  async apArAging<T = unknown>(params: Record<string, unknown>) {
    const { data } = await api.get<T>('/ap-ar-aging-report', { params });
    return data;
  },
};
