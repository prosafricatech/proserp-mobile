import type { ApprovedRequisition } from '../../../api/modules/processApproval/approvedRequisitions/services';
import { dictionary } from '../../../i18n';

const t = dictionary.approvedRequisitions;

// Counters and the "fully processed" tick of web ApprovedRequisitionsListItem.
export function approvedProgress(approved: ApprovedRequisition) {
  const isPayment = ['PAYMENT', 'IMPREST'].includes(approved.process_type);
  const isPurchase = approved.process_type === 'PURCHASE';
  const isMaterial = approved.process_type === 'MATERIAL';
  const paymentsCount = isPayment || isMaterial ? approved.payments_count || 0 : 0;
  const purchasesCount = isPurchase || isMaterial ? approved.purchase_orders_count || 0 : 0;
  const issuesCount = isMaterial ? approved.issues_count || 0 : 0;
  const paymentsOrPurchasesCount = isPayment ? paymentsCount : purchasesCount;
  const isFullyPaid = approved.is_fully_paid === true;
  const isFullyProcessed = isMaterial
    ? !!approved.is_fully_fulfilled
    : isPayment
      ? isFullyPaid
      : !!approved.is_fully_ordered;
  const hasProcessItems = paymentsOrPurchasesCount > 0 || issuesCount > 0;
  return {
    isPayment,
    isPurchase,
    isMaterial,
    isImprest: approved.process_type === 'IMPREST',
    isFullyPaid,
    isFullyProcessed,
    issuesCount,
    paymentsOrPurchasesCount,
    // Web shows the counter unless a single payment/order completed the requisition.
    showCounter:
      hasProcessItems && (!isFullyProcessed || paymentsOrPurchasesCount > 1 || issuesCount > 0),
    counterLabel: isPayment ? t.paymentsCount : t.purchaseOrdersCount,
    counterIcon: isPayment ? 'credit-card-check-outline' : 'cart-outline',
    fullyLabel: isMaterial ? t.fullyFulfilled : isPayment ? t.fullyPaid : t.fullyOrdered,
  };
}

export const approvedAmount = (approved: ApprovedRequisition) =>
  (Number(approved.amount || 0) + Number(approved.vat_amount || 0)).toLocaleString('en-US', {
    style: 'currency',
    currency: approved.currency?.code || 'USD',
  });
