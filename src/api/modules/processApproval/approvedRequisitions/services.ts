import type { Paginated } from '../../../../auth/types';
import { api } from '../../../client';
import type { ApprovedPaymentRow } from '../../accounts/transactions/payments/services';
import type { ApprovedPurchaseOrderRow } from '../../procurement/purchaseOrders/services';
import type {
  Requisition,
  RequisitionAdditionalCost,
  RequisitionApproval,
  RequisitionItem,
  RequisitionTypeFilter,
} from '../requisitions/services';

// live-repo approvedRequisitions/ApprovalRequisitionType.tsx: a final approval row with its
// requisition summary and fulfilment counters.
export type ApprovedRequisition = RequisitionApproval & {
  approval_date: string;
  process_type: 'PURCHASE' | 'MATERIAL' | 'PAYMENT' | 'IMPREST';
  currency?: { id?: number; code?: string; name?: string };
  requisition: Requisition & { attachments_count?: number };
  next_approval_level?: { id?: number; is_final?: number; role?: { name?: string } } | null;
  can_retire?: boolean;
  is_fully_paid?: boolean;
  is_fully_ordered?: boolean;
  is_fully_issued?: boolean;
  is_fully_fulfilled?: boolean;
  has_issues?: boolean;
  payments_count?: number;
  purchase_orders_count?: number;
  issues_count?: number;
  imprest_amount?: number;
};

// The approval with its lines, read by ImprestRetirementForm when retiring an imprest.
export type ApprovedRequisitionDetails = Omit<ApprovedRequisition, 'items'> & {
  ledger_id?: number;
  currency?: { id?: number; code?: string; name?: string; exchangeRate?: number };
  imprest_ledger_balance?: { amount: number; side: string } | null;
  imprest_ledger?: { id?: number; name?: string };
  items?: (RequisitionItem & {
    fulfillment_type?: string;
    store?: { id?: number; name?: string };
    unpaid_amount?: number;
    vat_percentage?: number;
    ledger_name?: string;
    description?: string;
    unordered_quantity?: number;
    unissued_quantity?: number;
  })[];
  additional_costs?: RequisitionAdditionalCost[];
};

export type FulfilmentStatus = 'all' | 'none' | 'partial' | 'full';

// Query params of web ApprovedRequisitionsRqList.
export type ApprovedRequisitionsFilters = {
  process_type: RequisitionTypeFilter;
  cost_center_ids: number[];
  from: string | null;
  to: string | null;
  payment_status?: FulfilmentStatus;
  order_status?: FulfilmentStatus;
  my_requisitions?: boolean;
};

export const approvedRequisitionsApi = {
  // Web: approvalChainsServices.getApprovalRequisitionsList → BFF → /approved-requisitions.
  async list(
    params: { page: number; limit: number; keyword: string } & ApprovedRequisitionsFilters
  ) {
    const { data } = await api.get<Paginated<ApprovedRequisition>>('/approved-requisitions', {
      params,
    });
    return data;
  },
  // Web: requisitionsServices.getApprovedPayments → /approved-requisitions/{id}/payments.
  async payments(id: number) {
    const { data } = await api.get<ApprovedPaymentRow[]>(`/approved-requisitions/${id}/payments`);
    return Array.isArray(data) ? data : [];
  },
  // Web: requisitionsServices.getApprovedPurchaseOrders → /approved-requisitions/{id}/purchase-orders.
  async purchaseOrders(id: number) {
    const { data } = await api.get<ApprovedPurchaseOrderRow[]>(
      `/approved-requisitions/${id}/purchase-orders`
    );
    return Array.isArray(data) ? data : [];
  },
  // Web: requisitionsServices.getApprovedRequisitionDetails → /approved-requisitions/{id}.
  async details(id: number) {
    const { data } = await api.get<ApprovedRequisitionDetails>(`/approved-requisitions/${id}`);
    return data;
  },
};
