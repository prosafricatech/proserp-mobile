import { api } from '../../../client';

type Named = { id?: number; name?: string };

// A row of GET /approved-requisitions/{id}/issues: an inventory consumption or a transfer.
export type ApprovedIssueRow = {
  id: number;
  issue_type: 'consume' | 'transfer';
  consumptionNo?: string;
  transferNo?: string;
  date?: string;
  store?: Named | null;
  source_store?: Named | null;
  destination_store?: Named | null;
  status?: string;
  narration?: string | null;
  amount?: number;
  details?: { amount?: number }[];
};

// GET /inventory-consumptions/{id} (InventoryConsumptionPDF).
export type InventoryConsumption = {
  id: number;
  consumptionNo: string;
  consumption_date: string;
  store: Named;
  cost_center: Named;
  narration?: string | null;
  creator: { name?: string };
  items: {
    product: Named;
    description?: string | null;
    quantity: number;
    measurement_unit: { symbol?: string };
  }[];
  journals: { debit_ledger?: Named }[];
};

// GET /inventory-transfers/{id} (InventoryTransferPDF).
export type InventoryTransfer = {
  id: number;
  transferNo: string;
  transfer_date: string;
  type?: string;
  source_cost_center?: Named | null;
  destination_cost_center?: Named | null;
  source_store?: Named | null;
  destination_store?: Named | null;
  vehicle_information?: string | null;
  driver_information?: string | null;
  narration?: string | null;
  creator?: { name?: string };
  items: { id: number; product: Named; measurement_unit?: { symbol?: string }; quantity: number }[];
};

export type IssuePayload = {
  issue_date: string;
  narration?: string;
  reference?: string;
  items: {
    requisition_approval_product_item_id: number;
    quantity: number;
    issue_type: 'consume' | 'transfer';
    destination_store_id?: number;
  }[];
};

export const storeIssuesApi = {
  // Web: requisitionsServices.getApprovedIssues → /approved-requisitions/{id}/issues.
  async forApproval(requisitionApprovalId: number) {
    const { data } = await api.get<ApprovedIssueRow[] | { data: ApprovedIssueRow[] }>(
      `/approved-requisitions/${requisitionApprovalId}/issues`
    );
    return Array.isArray(data) ? data : (data?.data ?? []);
  },
  // Web: requisitionsServices.issueApprovedItems → POST /approved-requisitions/{id}/issues.
  async issue(requisitionApprovalId: number, payload: IssuePayload) {
    const { data } = await api.post<{ message?: string }>(
      `/approved-requisitions/${requisitionApprovalId}/issues`,
      payload
    );
    return data;
  },
  // Web: inventoryConsumptionsServices.show → /inventory-consumptions/{id}.
  async consumption(id: number) {
    const { data } = await api.get<InventoryConsumption>(`/inventory-consumptions/${id}`);
    return data;
  },
  // Web: inventoryTransferServices.transferDetails → /inventory-transfers/{id}.
  async transfer(id: number) {
    const { data } = await api.get<InventoryTransfer>(`/inventory-transfers/${id}`);
    return data;
  },
};
