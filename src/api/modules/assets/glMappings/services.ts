// Port of live-repo assets/glMappings/assetGlMappings-services.js (web BFF routes
// /api/assets/gl-mappings and /api/assets/gl-mappings/[id]). Each BFF route forwards to the
// backend with the same path, method, query and body.

import { api } from '../../../client';
import type { LedgerOption } from '../../accounts/ledgers/services';
import type {
  AssetAmount,
  AssetCategory,
  AssetListParams,
  AssetMessage,
  AssetPage,
  DepreciationMethod,
} from '../types';

/** A ledger a mapping posts to, as the backend sends it with the mapping. */
export type AssetGlMappingLedger = LedgerOption;

/**
 * An asset category's GL mapping: the ledgers its assets post to, and the defaults a new asset of
 * the category starts with. A row of GET /assets/gl-mappings (the list, its row actions, and the
 * form in edit mode, which web fills from the row).
 */
export type AssetGlMapping = {
  id: number;
  product_category_id: number;
  product_category?: AssetCategory | null;
  asset_ledger_id: number;
  asset_ledger?: AssetGlMappingLedger | null;
  accumulated_depreciation_ledger_id: number;
  accumulated_depreciation_ledger?: AssetGlMappingLedger | null;
  depreciation_expense_ledger_id: number;
  depreciation_expense_ledger?: AssetGlMappingLedger | null;
  disposal_gain_loss_ledger_id: number;
  disposal_gain_loss_ledger?: AssetGlMappingLedger | null;
  default_useful_life_months?: number | null;
  default_depreciation_method?: DepreciationMethod | null;
  default_depreciation_rate?: AssetAmount | null;
};

/** What the form sends: web's form values after its yup schema. */
export type AssetGlMappingPayload = {
  product_category_id: number;
  asset_ledger_id: number;
  accumulated_depreciation_ledger_id: number;
  depreciation_expense_ledger_id: number;
  disposal_gain_loss_ledger_id: number;
  /** null when left empty. */
  default_useful_life_months: number | null;
  /** '' for web's "—" (no default method). */
  default_depreciation_method: DepreciationMethod | '' | null;
  /** null when left empty. */
  default_depreciation_rate: number | null;
};

export const assetGlMappingsApi = {
  // Web: getList → /api/assets/gl-mappings → GET /assets/gl-mappings.
  async list({ keyword, page, limit }: AssetListParams) {
    const { data } = await api.get<AssetPage<AssetGlMapping>>('/assets/gl-mappings', {
      params: { keyword, page, limit },
    });
    return data;
  },

  // Web: add → /api/assets/gl-mappings → POST /assets/gl-mappings.
  async add(payload: AssetGlMappingPayload) {
    const { data } = await api.post<AssetMessage>('/assets/gl-mappings', payload);
    return data;
  },

  // Web sends the id in the body too.
  // Web: update → /api/assets/gl-mappings/{id} → PUT /assets/gl-mappings/{id}.
  async update(payload: AssetGlMappingPayload & { id: number }) {
    const { data } = await api.put<AssetMessage>(`/assets/gl-mappings/${payload.id}`, payload);
    return data;
  },

  // Web: delete → /api/assets/gl-mappings/{id} → DELETE /assets/gl-mappings/{id}.
  async remove(id: number) {
    const { data } = await api.delete<AssetMessage>(`/assets/gl-mappings/${id}`);
    return data;
  },
};
