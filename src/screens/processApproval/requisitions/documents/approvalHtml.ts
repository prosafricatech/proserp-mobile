import type {
  Requisition,
  RequisitionApproval,
} from '../../../../api/modules/processApproval/requisitions/services';
import type { Organization } from '../../../../auth/types';
import {
  documentColors,
  documentShell,
  esc,
  info,
  itemsTable,
  money,
  totalRow,
} from '../../../../components/documents/documentHtml';
import { readableDate } from '../../../dashboard/format';

// Port of live-repo ApprovalPDF.tsx, plus the imprest ledger block of ApprovalOnScreen.tsx
// (the same HTML is the on-screen view and the PDF).
export function approvalHtml(
  approval: RequisitionApproval,
  requisition: Requisition,
  organization: Organization,
  printedBy?: string
) {
  const { main } = documentColors(organization);
  const source = { ...requisition, ...(approval.requisition ?? {}) } as Requisition;
  const type = String(source.process_type ?? '').toLowerCase();
  const isPurchase = ['purchase', 'material'].includes(type);
  const isMaterial = type === 'material';
  const isImprest = type === 'imprest';
  const items = approval.items ?? [];
  const additionalCosts = isPurchase
    ? (approval.additional_costs ?? source.additional_costs ?? [])
    : [];
  const totalAdditional = additionalCosts.reduce((sum, cost) => sum + Number(cost.amount || 0), 0);
  const totalVAT = items
    .filter((item) => (item.vat_percentage || 0) > 0)
    .reduce(
      (sum, item) =>
        sum +
        Number(item.rate || 0) * Number(item.quantity || 0) * (item.vat_percentage || 0) * 0.01,
      0
    );
  const productsTotal = items.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.rate || 0),
    0
  );
  const grandTotal = productsTotal + totalVAT + totalAdditional;
  const currency = source.currency?.code;
  const status = approval.status?.toLowerCase();

  const title = isMaterial
    ? 'Material Requisition Approval'
    : isPurchase
      ? 'Purchase Requisition Approval'
      : isImprest
        ? 'Imprest Requisition Approval'
        : 'Payment Requisition Approval';

  const imprestLedger = approval.imprest_ledger || requisition.imprest_ledger;
  const imprestBalance = approval.imprest_ledger_balance_at_approval;

  const costs = additionalCosts
    .map((cost, index) =>
      totalRow(
        cost.credit_ledger_name || cost.ledger?.name || cost.name || `Additional Cost ${index + 1}`,
        `${cost.currency?.code || cost.currency_name || currency || ''} ${Number(cost.amount || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`.trim(),
        main
      )
    )
    .join('');

  const body = `
  <div class="row" style="margin-bottom:10px">
    ${info('Approval Date', readableDate(approval.approval_date), main)}
    ${info('Date Required', source.date_required ? readableDate(source.date_required) : '-', main)}
    ${isImprest && imprestLedger ? info('Imprest Ledger', `${imprestLedger.name ?? ''}${imprestBalance ? ` — Current Balance: ${imprestBalance.amount?.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${imprestBalance.side}` : ''}`, main) : ''}
    ${requisition.cost_center?.name ? info('Cost Center', requisition.cost_center.name, main) : ''}
  </div>
  ${status === 'returned' ? `<div class="row" style="margin-bottom:10px">${info('Returned To', approval.returned_to_level?.role?.name || 'Requester', main)}</div>` : ''}
  ${itemsTable({
    items,
    organization,
    nameLabel: isPurchase || isMaterial ? 'Product' : 'Ledger',
    showVat: isPurchase && Number(approval.vat_amount || 0) > 0,
    currency,
    serial: (index) => `${index + 1}.`,
    unit: (item) =>
      item.measurement_unit?.symbol || item.requisition_ledger_item?.measurement_unit?.symbol,
    name: (item) => {
      const mainName =
        isPurchase || isMaterial
          ? item.requisition_product?.product?.name
          : item.requisition_ledger_item?.ledger?.name;
      const isCredit = item.credit_ledger_id !== null && item.credit_ledger_id !== undefined;
      return `${esc(mainName)}${isCredit && item.credit_ledger?.name ? `<div style="font-size:8px;color:#666;margin-top:2px">(${esc(item.credit_ledger.name)})</div>` : ''}`;
    },
  })}
  <table class="totals">
    ${totalRow('Total', money(productsTotal, currency), main)}
    ${isPurchase ? costs : ''}
    ${isPurchase && totalVAT > 0 ? totalRow('VAT', money(totalVAT, currency), main) : ''}
    ${isPurchase && (totalVAT > 0 || totalAdditional > 0) ? totalRow('Grand Total', money(grandTotal, currency), main) : ''}
  </table>
  ${approval.remarks ? `<div class="row" style="margin-bottom:10px">${info('Remarks', approval.remarks, main)}</div>` : ''}
  <div class="row" style="margin-bottom:10px">
    ${info('Requested By:', source.creator?.name ?? '', main)}
    ${info('Approved By:', approval.creator?.name ?? '', main)}
  </div>`;

  return documentShell({
    organization,
    title,
    number: source.requisitionNo,
    watermark: status === 'rejected' ? 'REJECTED' : status === 'returned' ? 'RETURNED' : undefined,
    body,
    printedBy,
  });
}
