import type { Paginated } from '../../../../auth/types';
import { api } from '../../../client';
import type { ProductOption } from '../../processApproval/requisitions/services';
import type { InventoryTransfer } from '../storeIssues/services';

// Port of live-repo procurement/stores/[store_id]/inventoryTransfer/inventoryTransfer-services.js.
// Paths are the backend URLs that the Next route handlers under src/app/api/inventoryTransfer/**
// and src/app/api/stores/[id]/getInventoryTransferList forward to (not the BFF paths).

type Named = { id?: number; name?: string };

// Values of web InventoryTransferTypeSelector / InventoryTransferDirectionSelector.
export type InventoryTransferType = 'external' | 'cost center change' | 'internal';
export type InventoryTransferDirection = 'all' | 'in' | 'out';

// One row of GET /stores/{id}/inventory-transfers. `type` and `status` are backend labels
// such as "External" and "Partially Received".
export type InventoryTransferRow = {
  id: number;
  transferNo: string;
  transfer_date: string;
  type?: string;
  status: string;
  is_editable?: boolean;
  external_transfer?: unknown;
  cost_center_change_transfer?: unknown;
  source_store_id: number;
  destination_store_id?: number | null;
  source_store?: Named | null;
  destination_store?: Named | null;
  source_cost_center?: Named | null;
  destination_cost_center?: Named | null;
};

// One line of GET /inventory-transfers/{id}.
export type InventoryTransferItem = {
  id: number;
  product_id?: number;
  product: ProductOption;
  quantity: number;
  measurement_unit_id?: number;
  measurement_unit?: { id?: number; symbol?: string; allows_fractional?: boolean };
  unit_symbol?: string;
  conversion_factor?: number;
  unreceived_quantity?: number;
  sending_movement?: { quantity?: number | string } | null;
};

// GET /inventory-transfers/{id}: also what storeIssueHtml's inventoryTransferHtml prints.
export type InventoryTransferDetails = Omit<InventoryTransfer, 'items'> &
  Omit<InventoryTransferRow, 'transferNo' | 'transfer_date' | 'type'> & {
    receivable_ledger_id?: number | null;
    items: InventoryTransferItem[];
  };

// One row of GET /inventory-transfers/{id}/trns (Transfer Receipt Notes).
export type InventoryTrnRow = {
  id: number;
  trnNo: string;
  date_received: string;
  remarks?: string | null;
};

// GET /trns/{id} (InventoryTransferTrnPDF / InventoryTransferTrnOnScreen).
export type InventoryTrnDetails = InventoryTrnRow & {
  transfer: { transferNo: string };
  creator?: { name?: string };
  items: { product: Named; measurement_unit?: { symbol?: string }; quantity: number }[];
};

export type InventoryTransfersListParams = {
  store_id: number;
  type: InventoryTransferType;
  keyword: string;
  page: number;
  limit: number;
  from?: string | null;
  to?: string | null;
};

export type InventoryTransferPayload = {
  id?: number;
  transfer_date: string;
  type: string;
  vehicle_information: string;
  driver_information: string;
  source_cost_center_id: number | null;
  change_cost_center: 0 | 1;
  destination_cost_center_id: number | null;
  source_store_id: number;
  receivable_ledger_id?: number | null;
  destination_store_id: number | null;
  narration: string;
  items: {
    product_id: number;
    quantity: number;
    measurement_unit_id?: number;
    conversion_factor: number;
  }[];
};

export type InventoryTransferReceivePayload = {
  id: number;
  date_received: string;
  store_id: number;
  remarks: string;
  items: { unreceived_quantity: number; quantity: number; inventory_transfer_item_id: number }[];
};

// GET /pos/delivery-addresses: earlier vehicle and driver entries, offered as suggestions.
export type DeliverySuggestions = { vehicles?: string[]; drivers?: string[] };

type Message = { message?: string };

export const inventoryTransfersApi = {
  // WEB-QUIRK: web getList forwards only store_id/type/keyword/page/limit/from/to, so the
  // Direction filter never reaches the backend. Extra fields passed in are dropped here too.
  // Web: getList → /api/stores/{store_id}/getInventoryTransferList → GET /stores/{store_id}/inventory-transfers.
  async list({ store_id, type, keyword, page, limit, from, to }: InventoryTransfersListParams) {
    const { data } = await api.get<Paginated<InventoryTransferRow>>(
      `/stores/${store_id}/inventory-transfers`,
      { params: { store_id, type, keyword, page, limit, from, to } }
    );
    return data;
  },
  // Web: add → /api/inventoryTransfer/add → POST /inventory-transfers.
  async create(payload: InventoryTransferPayload) {
    const { data } = await api.post<Message>('/inventory-transfers', payload);
    return data;
  },
  // Web: transferDetails → /api/inventoryTransfer/{id}/transferDetails → GET /inventory-transfers/{id}.
  async show(id: number) {
    const { data } = await api.get<InventoryTransferDetails>(`/inventory-transfers/${id}`);
    return data;
  },
  // Web: update → /api/inventoryTransfer/{id}/update → PUT /inventory-transfers/{id}.
  async update(payload: InventoryTransferPayload & { id: number }) {
    const { data } = await api.put<Message>(`/inventory-transfers/${payload.id}`, payload);
    return data;
  },
  // Web: delete → /api/inventoryTransfer/{id}/delete → DELETE /inventory-transfers/{id}.
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/inventory-transfers/${id}`);
    return data;
  },
  // Web: receive → /api/inventoryTransfer/{id}/receive → POST /inventory-transfers/{id}/receive.
  async receive(payload: InventoryTransferReceivePayload) {
    const { data } = await api.post<Message>(`/inventory-transfers/${payload.id}/receive`, payload);
    return data;
  },
  // Web: getInventoryTrns → /api/inventoryTransfer/{id}/getInventoryTrns → GET /inventory-transfers/{id}/trns.
  async trns(transferId: number) {
    const { data } = await api.get<InventoryTrnRow[]>(`/inventory-transfers/${transferId}/trns`);
    return data ?? [];
  },
  // Web: trnDetails → /api/inventoryTransfer/{id}/trnDetails → GET /trns/{id}.
  async trn(id: number) {
    const { data } = await api.get<InventoryTrnDetails>(`/trns/${id}`);
    return data;
  },
  // Web: unReceiveTrn → /api/inventoryTransfer/{id}/unReceiveTrn → DELETE /trns/{id}.
  async unreceiveTrn(id: number) {
    const { data } = await api.delete<Message>(`/trns/${id}`);
    return data;
  },
  // Web: storeServices.getAddresses → /api/stores/getAddresses → GET /pos/delivery-addresses.
  async deliverySuggestions() {
    const { data } = await api.get<DeliverySuggestions>('/pos/delivery-addresses');
    return data ?? {};
  },
};
