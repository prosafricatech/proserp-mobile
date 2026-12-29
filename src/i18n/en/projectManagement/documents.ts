// Project Management strings for the claim and subcontract certificate documents (on-screen
// preview and PDF), read as dictionary.projectManagement.documents. Filled by S9. Keep keys
// aligned with src/i18n/sw/projectManagement/documents.ts.
const documents = {
  // ---- The payment claim document. Copied from web dictionary.projectManagement.claims.doc
  // (src/dictionaries/en/projectManagement/wbsBudgetsClaims.json), plus the document dialog's
  // claims.actions.withClaimDerivations and claims.common.close. ----
  claim: {
    paymentClaim: 'Payment Claim',
    invoice: 'Invoice',
    project: 'Project',
    claimDate: 'Claim Date',
    remarks: 'Remarks',
    summary: 'Summary',
    sn: 'S/N',
    particulars: 'Particulars',
    amountWithCurrency: 'Amount ({currency})',
    grossAmountCertified: 'Gross Amount Certified',
    vatPercent: 'VAT ({percent}%)',
    grandTotalWithCurrency: 'Grand Total ({currency})',
    claimDerivations: 'Claim Derivations',
    priceSchedule: 'Price Schedule',
    quantity: 'Quantity',
    description: 'Description',
    unit: 'Unit',
    qty: 'Qty',
    rate: 'Rate',
    amount: 'Amount',
    previous: 'Previous',
    present: 'Present',
    cumulative: 'Cumulative',
    prevQty: 'Prev. Qty',
    presQty: 'Pres. Qty',
    cumQty: 'Cum. Qty',
    prevAmt: 'Prev. Amt',
    presAmt: 'Pres. Amt',
    cumAmt: 'Cum. Amt',
    grandTotalUpper: 'GRAND TOTAL ({currency})',
    preparedBy: 'Prepared By',
    withClaimDerivations: 'With Claim Derivations',
    close: 'Close',
  },
  // ---- The subcontract certificate document. Copied from web
  // dictionary.projectManagement.certificatePreview
  // (src/dictionaries/en/projectManagement/projectsCore.json), plus the document dialog's
  // certificates.withCertifiedItems and dashboard.close. ----
  certificate: {
    certificate: 'Certificate',
    certificateUpper: 'CERTIFICATE',
    bill: 'Bill: {billNo}',
    certificateDate: 'Certificate Date',
    subcontractor: 'Subcontractor',
    remarks: 'Remarks',
    summary: 'Summary',
    sn: 'S/N',
    particulars: 'Particulars',
    amountCurrency: 'Amount ({currency})',
    grandTotalCurrency: 'Grand Total ({currency})',
    grandTotalUpper: 'GRAND TOTAL ({currency})',
    grandTotalUpperPlain: 'GRAND TOTAL {currency}',
    certifiedItems: 'Certified Items',
    priceSchedule: 'Price Schedule',
    quantity: 'Quantity',
    description: 'Description',
    unit: 'Unit',
    qty: 'Qty',
    unitRate: 'Unit Rate',
    unitRateCurrency: 'Unit Rate ({currency})',
    amount: 'Amount',
    previous: 'Previous',
    present: 'Present',
    cumulative: 'Cumulative',
    preparedBy: 'Prepared By:',
    grossAmountCertified: 'Gross Amount Certified',
    system: 'System',
    // Web hardcodes `VAT (${vatPercentage}%)` in CertificateOnScreen and CertificatePDF.
    vatPercent: 'VAT ({percent}%)',
    withCertifiedItems: 'With Certified Items',
    close: 'Close',
  },
};

export default documents;
