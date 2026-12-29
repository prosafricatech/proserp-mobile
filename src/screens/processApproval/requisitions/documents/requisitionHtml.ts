import type { Requisition } from '../../../../api/modules/processApproval/requisitions/services';
import type { Organization } from '../../../../auth/types';
import {
  documentColors,
  documentShell,
  esc,
  info,
  itemsTable,
  plain,
  totalRow,
} from '../../../../components/documents/documentHtml';
import { readableDate } from '../../../dashboard/format';

// Port of live-repo processApproval/RequisitionPDF.tsx.
export function requisitionHtml(
  requisition: Requisition,
  organization: Organization,
  printedBy?: string
) {
  const { main } = documentColors(organization);
  const type = String(requisition.approval_chain?.process_type ?? '').toLowerCase();
  const isPurchase = ['purchase', 'material'].includes(type);
  const isMaterial = type === 'material';
  const isImprest = type === 'imprest';
  const items = requisition.items ?? [];
  const additionalCosts = isPurchase ? (requisition.additional_costs ?? []) : [];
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
  const currency = requisition.currency?.code;

  const title = isMaterial
    ? 'Material Requisition'
    : isPurchase
      ? 'Purchase Requisition'
      : isImprest
        ? 'Imprest Requisition'
        : 'Payment Requisition';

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
  <div class="row">
    ${info('Requisition Date', readableDate(requisition.requisition_date), main)}
    ${info('Date Required', requisition.date_required ? readableDate(requisition.date_required) : '-', main)}
    ${info('Cost Center', requisition.cost_center?.name ?? '', main)}
  </div>
  ${itemsTable({
    items,
    organization,
    nameLabel: isPurchase ? 'Product' : 'Ledger',
    showVat: isPurchase && Number(requisition.vat_amount || 0) > 0,
    currency,
    name: (item) => esc(isPurchase ? item.product?.name : item.ledger?.name),
  })}
  <table class="totals" style="margin-top:50px">
    ${totalRow('Total', plain(productsTotal), main)}
    ${isPurchase ? costs : ''}
    ${isPurchase && totalVAT > 0 ? totalRow('VAT', plain(totalVAT), main) : ''}
    ${isPurchase && (totalVAT > 0 || totalAdditional > 0) ? totalRow('Grand Total', plain(grandTotal), main) : ''}
  </table>
  ${requisition.remarks ? `<div class="row" style="margin-bottom:10px">${info('Remarks', requisition.remarks, main)}</div>` : ''}
  <div class="row" style="margin-bottom:10px">${info('Requested By', requisition.creator?.name ?? '', main)}</div>
  ${(requisition.approvals ?? [])
    .map(
      (approval) =>
        `<div style="margin-bottom:10px"><div class="min" style="color:${main}">${esc(approval.status_label)}</div><div class="min">${esc(readableDate(approval.approval_date))}</div><div class="min remark">${esc(approval.remarks)}</div></div>`
    )
    .join('')}`;

  return documentShell({
    organization,
    title,
    number: requisition.requisitionNo,
    watermark: requisition.status === 'rejected' ? 'REJECTED' : undefined,
    body,
    printedBy,
  });
}
