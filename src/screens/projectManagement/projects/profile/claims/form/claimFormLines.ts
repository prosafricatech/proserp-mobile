// The claim form's line types, totals and payload mapping: the parts of live-repo
// projectManagement/projects/profile/claims/form/ProjectClaimsForm.tsx (amount calculation,
// submitForm) that its tabs and rows share.
import type {
  AdjustmentPayload,
  ClaimPayload,
  DocumentAdjustment,
  MeasurementUnitRef,
} from '../../../../../../api/modules/projectManagement/types';

// A deliverable as a line holds it: the details response's project_deliverable / deliverable,
// or the option picked in the line form (web getAllDeliverables entry).
export type ClaimDeliverableRef = {
  id: number;
  description?: string;
  code?: string | null;
  contract_rate?: number;
  rate?: number;
  currency_id?: number;
  unit_symbol?: string;
  group_name?: string;
  top_group_name?: string;
  measurement_unit?: MeasurementUnitRef | null;
};

// One claimed deliverable line: a claim_items row of GET /project-payment-claims/{id}/details, or
// what the line form builds (web formData plus project_deliverable).
export type ClaimDeliverableLine = {
  id?: number;
  project_deliverable_id?: number;
  project_deliverable?: ClaimDeliverableRef | null;
  deliverable?: ClaimDeliverableRef | null;
  revenue_ledger_id?: number;
  revenue_ledger?: { id: number; name?: string } | null;
  certified_quantity?: number | string;
  // The rate typed in the line form (web keeps it on the line, but never sends it).
  rate?: number;
  remarks?: string | null;
  unit_symbol?: string;
  measurement_unit?: MeasurementUnitRef | null;
  response_uncertified_quantity?: number;
  amount?: number;
};

// One adjustment line: type '+' / '-' from the line form, 'addition' / 'deduction' from the
// backend.
export type ClaimAdjustmentLine = DocumentAdjustment;

// What the claim form needs from an open line form (the add form, or a row being edited), for
// "Add Item & Submit".
export type ClaimLineFormHandle<L> = {
  // Validates the form. Valid: the row editor closes and the promise resolves with the line, for
  // the claim form to apply (the add form is cleared once the line is on the list). Invalid: the
  // form shows its errors and the promise resolves null. It rejects if building the line throws.
  submit: () => Promise<L | null>;
  // The form holds input that is not on the list: the add form once something was typed, a row
  // editor whose values differ from its line.
  isDirty: () => boolean;
};

// ---------- Amounts ----------

// Web gross: each line's deliverable contract rate (else deliverable.rate) × certified quantity.
// WEB-QUIRK: the rate typed in a line form is not used here (nor sent); the summary always uses
// the deliverable's contract rate.
export const lineGross = (line: ClaimDeliverableLine) => {
  const rate = line.project_deliverable?.contract_rate || 0 || line.deliverable?.rate;
  return (rate || 0) * (Number(line.certified_quantity) || 0);
};

export const grossAmountOf = (lines: ClaimDeliverableLine[]) =>
  lines.reduce((sum, line) => sum + lineGross(line), 0);

export const isDeduction = (type?: string | null) => type === 'deduction' || type === '-';

// A "% of Gross" adjustment's amount (web rounds to cents).
export const percentageAmount = (gross: number, percentage: number | string) =>
  Math.round(gross * Number(percentage)) / 100;

// Web re-derives every percentage adjustment's amount whenever the gross changes (an effect on
// grossAmount); mobile derives them wherever the amounts are read (totals, rows, payload).
export const withPercentageAmounts = (adjustments: ClaimAdjustmentLine[], gross: number) =>
  adjustments.map((adjustment) => {
    if (adjustment.percentage == null) return adjustment;
    const amount = percentageAmount(gross, adjustment.percentage);
    return amount === Number(adjustment.amount) ? adjustment : { ...adjustment, amount };
  });

export const netAdjustmentsOf = (adjustments: ClaimAdjustmentLine[]) =>
  adjustments.reduce((sum, adjustment) => {
    const amount = Number(adjustment.amount) || 0;
    return isDeduction(adjustment.type) ? sum - amount : sum + amount;
  }, 0);

// Web toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).
export const twoDecimals = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Web summary figures: toLocaleString(undefined, { minimumFractionDigits: 2 }).
export const summaryAmount = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2 });

// ---------- Payload ----------

// Web submitForm: the header values with both line lists.
export const claimLinesPayload = (
  deliverableItems: ClaimDeliverableLine[],
  adjustments: ClaimAdjustmentLine[]
): Pick<ClaimPayload, 'claimed_deliverables' | 'adjustments'> => ({
  claimed_deliverables: deliverableItems.map((item) => ({
    project_deliverable_id: Number(item.project_deliverable_id || item.project_deliverable?.id),
    certified_quantity: Number(item.certified_quantity),
    revenue_ledger_id: item.revenue_ledger_id || item.revenue_ledger?.id,
    remarks: item.remarks || null,
  })),
  adjustments: adjustments.map((adjustment): AdjustmentPayload => ({
    description: adjustment.description,
    complement_ledger_id: adjustment.complement_ledger_id || adjustment.complement_ledger?.id,
    type: isDeduction(adjustment.type) ? 'deduction' : 'addition',
    amount: Number(adjustment.amount),
    percentage: adjustment.percentage != null ? Number(adjustment.percentage) : null,
  })),
});
