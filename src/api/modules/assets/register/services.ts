// Port of live-repo src/components/assets/register/assets-services.js: the Asset Register list,
// the asset form (create, edit, activate), delete, the disposal dialog (dispose, undo) and the
// opening-balance Excel import. Every BFF route under src/app/api/assets/ forwards to the backend
// path of the same name. Web's getOne is never called, and convertFromStock lives with the store
// stock services (src/api/modules/procurement/stores/stock/services.ts).

import { api } from '../../../client';
import { toFormData, type PickedFile } from '../../../upload';
import type {
  AssetDetail,
  AssetListParams,
  AssetMessage,
  AssetPage,
  AssetStatus,
  DepreciationMethod,
} from '../types';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Web's status filter: every asset ('all', sent as is) or one status. */
export type AssetStatusFilter = AssetStatus | 'all';

/** The register's filters as web sends them; 'all' when a filter is not set. */
export type AssetRegisterFilters = {
  product_category_id: number | 'all';
  store_id: number | 'all';
  status: AssetStatusFilter;
};

export type AssetRegisterParams = AssetListParams & AssetRegisterFilters;

/**
 * What the asset form sends (web posts every form value, cast by its yup schema): the same body
 * for create (with post_journal), edit and activate (with the asset's id).
 */
export type AssetPayload = {
  id?: number;
  product_id: number | null;
  identification: string | null;
  remarks: string | null;
  acquisition_date: string | null;
  acquisition_cost: number | null;
  salvage_value: number | null;
  depreciation_method: DepreciationMethod;
  useful_life_months: number | null;
  depreciation_rate: number | null;
  depreciation_start_date: string | null;
  accumulated_depreciation_bf: number | null;
  current_store_id: number | null;
  current_custodian_id: number | null;
  cost_center_id: number | null;
  is_bookable: boolean;
  billing_product_id: number | null;
  status: AssetStatus;
  credit_ledger_id: number | null;
  post_journal?: boolean;
};

export type DisposalMethod = 'sold' | 'scrapped' | 'written_off';

/** What the disposal dialog sends (web AssetDisposalDialogContent's form values). */
export type AssetDisposalPayload = {
  disposal_date: string;
  disposal_method: DisposalMethod;
  proceeds: number | null;
  proceeds_ledger_id: number | null;
  cost_center_id: number | null;
  remarks: string;
};

/** The import's multipart fields, named as web appends them. */
export type AssetImportPayload = {
  assets_excel: PickedFile;
  post_journal: '1' | '0';
  credit_ledger_id?: string;
};

export type AssetImportRowError = {
  row: number | string;
  error: string;
};

/** What the import answers (web's result view reads every field). */
export type AssetImportResult = {
  message?: string;
  imported?: number;
  skipped?: number;
  errors?: AssetImportRowError[];
};

export const assetRegisterApi = {
  // Web: assetsServices.getList → GET /api/assets → GET /assets (keyword, product_category_id,
  // store_id, status, page, limit; 'all' is passed through).
  async list({ keyword, product_category_id, store_id, status, page, limit }: AssetRegisterParams) {
    const { data } = await api.get<AssetPage<AssetDetail>>('/assets', {
      params: { keyword, product_category_id, store_id, status, page, limit },
    });
    return data;
  },

  // Web: assetsServices.add → POST /api/assets → POST /assets.
  async add(payload: AssetPayload) {
    const { data } = await api.post<AssetMessage>('/assets', payload);
    return data;
  },

  // Web: assetsServices.update → PUT /api/assets/{id} → PUT /assets/{id} (the body carries the id).
  async update(payload: AssetPayload & { id: number }) {
    const { data } = await api.put<AssetMessage>(`/assets/${payload.id}`, payload);
    return data;
  },

  // Web: assetsServices.activate → POST /api/assets/{id}/activate → POST /assets/{id}/activate
  // (the body carries the id).
  async activate(payload: AssetPayload & { id: number }) {
    const { data } = await api.post<AssetMessage>(`/assets/${payload.id}/activate`, payload);
    return data;
  },

  // Web: assetsServices.delete → DELETE /api/assets/{id} → DELETE /assets/{id}.
  async remove(id: number) {
    const { data } = await api.delete<AssetMessage>(`/assets/${id}`);
    return data;
  },

  // Web: assetsServices.dispose → POST /api/assets/{id}/dispose → POST /assets/{id}/dispose.
  async dispose(id: number, payload: AssetDisposalPayload) {
    const { data } = await api.post<AssetMessage>(`/assets/${id}/dispose`, payload);
    return data;
  },

  // Web: assetsServices.undoDisposal → DELETE /api/assets/disposals/{id} → DELETE
  // /assets/disposals/{id} (the asset's disposal id).
  async undoDisposal(disposalId: number) {
    const { data } = await api.delete<AssetMessage>(`/assets/disposals/${disposalId}`);
    return data;
  },

  // Web: assetsServices.downloadImportTemplate → POST /api/assets/import-template → POST
  // /assets/import-template (no body; the BFF asks for xlsx).
  async importTemplate() {
    const { data } = await api.post<ArrayBuffer>('/assets/import-template', undefined, {
      headers: { Accept: XLSX },
      responseType: 'arraybuffer',
    });
    return data;
  },

  // Web: assetsServices.bulkImport → POST /api/assets/bulk-import → POST /assets/bulk-import
  // (multipart: assets_excel, post_journal '1' / '0', credit_ledger_id when posting).
  async bulkImport(payload: AssetImportPayload) {
    const { data } = await api.post<AssetImportResult>('/assets/bulk-import', toFormData(payload));
    return data;
  },
};
