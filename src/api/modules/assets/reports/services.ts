// Port of live-repo assets/reports/assetReports-services.js (web BFF route
// /api/assets/reports/schedule): the Fixed Asset Schedule on screen (GET, forwarded unchanged)
// and as the backend's workbook (POST, which the BFF sends with an xlsx Accept header).

import { api } from '../../../client';
import type { AssetAmount } from '../types';

/** The schedule's inputs: web AssetSchedule's from and to (YYYY-MM-DD) and "show details". */
export type AssetScheduleParams = {
  from: string;
  to: string;
  detailed: boolean;
};

/** The nine figures of a schedule line: a category, one of its assets, or the totals. */
export type AssetScheduleFigures = {
  cost_bf?: AssetAmount | null;
  additions?: AssetAmount | null;
  disposals_cost?: AssetAmount | null;
  cost_cf?: AssetAmount | null;
  dep_bf?: AssetAmount | null;
  dep_charge?: AssetAmount | null;
  dep_released?: AssetAmount | null;
  dep_cf?: AssetAmount | null;
  nbv_cf?: AssetAmount | null;
};

/** One asset of a category (sent when the run asked for details). */
export type AssetScheduleAsset = AssetScheduleFigures & {
  code: string;
  asset_name?: string | null;
  identification?: string | null;
};

/** A category's line, and its assets when the run asked for details. */
export type AssetScheduleCategory = AssetScheduleFigures & {
  category_name: string;
  assets_count?: number | null;
  assets?: AssetScheduleAsset[] | null;
};

/** What GET /assets/reports/schedule answers (the parts web reads). */
export type AssetSchedule = {
  categories: AssetScheduleCategory[];
  totals: AssetScheduleFigures;
};

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export const assetReportsApi = {
  // `detailed` goes as 1 when on and is left out when off, as web sends it.
  // Web: getSchedule → /api/assets/reports/schedule → GET /assets/reports/schedule.
  async schedule({ from, to, detailed }: AssetScheduleParams) {
    const { data } = await api.get<AssetSchedule>('/assets/reports/schedule', {
      params: { from, to, detailed: detailed ? 1 : undefined },
    });
    return data;
  },

  // The backend builds the workbook (share the bytes with shareExcel). Web sends the dates only.
  // Web: downloadScheduleExcel → /api/assets/reports/schedule → POST /assets/reports/schedule.
  async scheduleExcel({ from, to }: Pick<AssetScheduleParams, 'from' | 'to'>) {
    const { data } = await api.post<ArrayBuffer>(
      '/assets/reports/schedule',
      { from, to },
      { headers: { Accept: XLSX }, responseType: 'arraybuffer' }
    );
    return data;
  },
};
