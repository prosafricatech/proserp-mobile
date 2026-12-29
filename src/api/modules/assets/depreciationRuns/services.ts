// Port of live-repo assets/depreciationRuns/depreciationRuns-services.js (web BFF routes
// /api/assets/depreciation-runs/** and /api/assets/depreciation-template). Every BFF route
// forwards to the backend with the same path, method, query and body. The backend records the
// auto-run template's timezone from the X-Timezone header, which src/api/client.ts sends with the
// device's timezone, like web's axios config.
//
// Web declares no types here (its components read `any`); the shapes below follow what the
// depreciation run screens read and send. Field names are the backend's.

import { api } from '../../../client';
import type { AssetAmount, AssetDetail, AssetMessage, AssetNamedRef, AssetPage } from '../types';

// ---------- Runs ----------

/** A run's status. Labels: dictionary.assets.depreciationRuns.list.status. */
export type DepreciationRunStatus = 'draft' | 'posted';

/** A user the backend names (the run's creator, the template's users). */
export type DepreciationUser = {
  id: number;
  name: string;
};

/** A ledger a journal or a preview line names. */
export type DepreciationLedger = {
  id?: number;
  name?: string | null;
};

/** A row of GET /assets/depreciation-runs (web DepreciationRunListItem). */
export type DepreciationRun = {
  id: number;
  // The period's first day (YYYY-MM-DD); web shows it as "MMMM YYYY".
  period_start: string;
  period_end?: string | null;
  narration?: string | null;
  status: DepreciationRunStatus;
  entries_count?: number | null;
  total_depreciation?: AssetAmount | null;
  creator?: Partial<DepreciationUser> | null;
};

/** One asset's charge in a run (the view's entries and the PDF). */
export type DepreciationRunEntry = {
  id: number;
  depreciation_amount?: AssetAmount | null;
  accumulated_depreciation_after?: AssetAmount | null;
  net_book_value_after?: AssetAmount | null;
  // Web reads code, product_item.product.name and .category.name, and cost_center.name.
  asset_detail?: AssetDetail | null;
};

/** A journal the run posted (one per category and cost center). */
export type DepreciationRunJournal = {
  id: number;
  amount?: AssetAmount | null;
  debit_ledger?: DepreciationLedger | null;
  credit_ledger?: DepreciationLedger | null;
  cost_centers?: AssetNamedRef[] | null;
};

/** GET /assets/depreciation-runs/{id}: the run with its entries and journals. */
export type DepreciationRunDetail = DepreciationRun & {
  entries?: DepreciationRunEntry[] | null;
  journals?: DepreciationRunJournal[] | null;
};

/** Web getList params: the year ('all' or a year) and JumboRqList's page and limit. */
export type DepreciationRunListParams = {
  year: string;
  page?: number;
  limit?: number;
};

// ---------- Preview and post ----------

/** What a period would charge for one category in one cost center (and the journal it posts). */
export type DepreciationPreviewCategory = {
  product_category_id: number;
  category_name?: string | null;
  cost_center_id?: number | null;
  cost_center_name?: string | null;
  assets_count?: number | null;
  depreciation_amount?: AssetAmount | null;
  depreciation_expense_ledger?: DepreciationLedger | null;
  accumulated_depreciation_ledger?: DepreciationLedger | null;
};

/** GET /assets/depreciation-runs/preview: web reads the missing mappings, lines and categories. */
export type DepreciationPreview = {
  // The names of the categories with assets to depreciate but no GL mapping.
  missing_mappings?: string[] | null;
  // One line per asset to charge (web only counts them).
  lines?: unknown[] | null;
  categories?: DepreciationPreviewCategory[] | null;
};

/** POST /assets/depreciation-runs: the period (YYYY-MM) and the narration. */
export type DepreciationRunPayload = {
  period: string;
  narration: string;
};

// ---------- Automatic depreciation (the template) ----------

/** GET /assets/depreciation-template (web DepreciationAutoRunAction and its dialog). */
export type DepreciationTemplate = {
  // False until the organization first saves the settings.
  exists?: boolean;
  enabled: boolean;
  // A day of the following month (1 to 28); null posts on the month's last day.
  run_day?: number | null;
  // YYYY-MM, like every period below.
  start_month?: string | null;
  narration?: string | null;
  posting_user?: DepreciationUser | null;
  notify_users?: DepreciationUser[] | null;
  notify_on_posted?: boolean;
  notify_on_skipped?: boolean;
  // The timezone the settings were saved in (the X-Timezone of that request).
  timezone?: string | null;
  latest_posted_period?: string | null;
  next_period?: string | null;
  last_run_at?: string | null;
  last_error?: string | null;
  last_error_period?: string | null;
};

/**
 * PUT /assets/depreciation-template, as web's dialog builds it. The user ids come from the
 * organization's users (web UsersSelector).
 */
export type DepreciationTemplatePayload = {
  enabled: boolean;
  run_day: number | null;
  start_month: string | null;
  narration: string;
  posting_user_id?: number | string;
  notify_user_ids: (number | string)[];
  notify_on_posted?: boolean;
  notify_on_skipped?: boolean;
};

const path = '/assets/depreciation-runs';

export const depreciationRunsApi = {
  // Web sends year ('all' or a year), page and limit; the BFF forwards the query string.
  // Web: depreciationRunsServices.getList → /api/assets/depreciation-runs → GET /assets/depreciation-runs.
  async list({ year, page, limit }: DepreciationRunListParams) {
    const { data } = await api.get<AssetPage<DepreciationRun>>(path, {
      params: { year, page, limit },
    });
    return data;
  },

  // Web: depreciationRunsServices.getOne → /api/assets/depreciation-runs/{id} → GET /assets/depreciation-runs/{id}.
  async show(id: number) {
    const { data } = await api.get<DepreciationRunDetail>(`${path}/${id}`);
    return data;
  },

  // `period` is YYYY-MM.
  // Web: depreciationRunsServices.preview → /api/assets/depreciation-runs/preview → GET /assets/depreciation-runs/preview.
  async preview(period: string) {
    const { data } = await api.get<DepreciationPreview>(`${path}/preview`, {
      params: { period },
    });
    return data;
  },

  // Web: depreciationRunsServices.post → /api/assets/depreciation-runs → POST /assets/depreciation-runs.
  async post(payload: DepreciationRunPayload) {
    const { data } = await api.post<AssetMessage>(path, payload);
    return data;
  },

  // Only the latest run can be rolled back; the backend refuses the others.
  // Web: depreciationRunsServices.rollback → /api/assets/depreciation-runs/{id} → DELETE /assets/depreciation-runs/{id}.
  async rollback(id: number) {
    const { data } = await api.delete<AssetMessage>(`${path}/${id}`);
    return data;
  },

  // The workbook the backend builds; share the bytes with shareExcel.
  // Web: depreciationRunsServices.exportExcel → /api/assets/depreciation-runs/{id}/export-excel → GET /assets/depreciation-runs/{id}/export-excel.
  async exportExcel(id: number) {
    const { data } = await api.get<ArrayBuffer>(`${path}/${id}/export-excel`, {
      responseType: 'arraybuffer',
    });
    return data;
  },

  // Web: depreciationRunsServices.getTemplate → /api/assets/depreciation-template → GET /assets/depreciation-template.
  async template() {
    const { data } = await api.get<DepreciationTemplate>('/assets/depreciation-template');
    return data;
  },

  // Web: depreciationRunsServices.saveTemplate → /api/assets/depreciation-template → PUT /assets/depreciation-template.
  async saveTemplate(payload: DepreciationTemplatePayload) {
    const { data } = await api.put<Partial<AssetMessage>>('/assets/depreciation-template', payload);
    return data;
  },
};
