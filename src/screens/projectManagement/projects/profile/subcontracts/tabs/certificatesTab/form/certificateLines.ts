// The certificate form's line types, totals and payload mapping: the parts of live-repo
// projectManagement/projects/profile/subcontracts/tabs/certificatesTab/form/CertificateForm.tsx
// (REAL-TIME CALCULATIONS, the percentage effect, submitForm) that its tabs and rows share.
import type {
  AdjustmentPayload,
  CertificatePayload,
  DocumentAdjustment,
  MeasurementUnitRef,
} from '../../../../../../../../api/modules/projectManagement/types';

// One certified task line: an items row of GET /project-subcontract-certificates/{id}, or what
// the task line form builds (web newItem: the form values plus unit_symbol and rate).
export type CertifiedTaskLine = {
  id?: number;
  project_subcontract_task_id?: number;
  // The details response's task, or the picked subcontract task's project_task.
  task?: {
    id?: number;
    name?: string;
    rate?: number;
    measurement_unit?: MeasurementUnitRef | null;
  } | null;
  task_name?: string;
  certified_quantity?: number | string;
  remarks?: string | null;
  rate?: number;
  unit_symbol?: string;
  measurement_unit?: MeasurementUnitRef | null;
  // GET /project-subcontract-tasks/{id}?as_at answers, checked by the line form.
  response_uncertified_quantity?: number;
  response_executed_quantity?: number;
};

// One adjustment line: type '+' / '-' from the line form, 'addition' / 'deduction' from the
// backend.
export type AdjustmentLine = DocumentAdjustment;

// What the certificate form needs from an open line form (the add form, or a row being edited)
// for "Add & Submit".
export type LineFormHandle = {
  // The form holds input that is not on the list: the add form once something was typed, a row
  // editor whose values differ from its line.
  isDirty: () => boolean;
  // Validates the form. Valid: the line goes on the list exactly as its Add / Done button puts
  // it there, and the promise resolves true. Invalid: the form shows its errors and the promise
  // resolves false. It rejects if adding the line throws.
  submit: () => Promise<boolean>;
};

// ---------- Row keys ----------

// Web keys the rows `item.id ?? index`: a saved line's id can equal a new line's position, and
// removing a line hands an open row editor to the next line. Mobile keys saved lines by id and
// gives each new line a key of its own the first time it is listed.
const newLineKeys = new WeakMap<object, string>();
let newLineCount = 0;

export const lineKey = (line: { id?: number }) => {
  if (line.id != null) return `id-${line.id}`;
  let key = newLineKeys.get(line);
  if (!key) {
    newLineCount += 1;
    key = `new-${newLineCount}`;
    newLineKeys.set(line, key);
  }
  return key;
};

// ---------- Amounts ----------

// Web: item.rate ?? item.task?.rate ?? 0.
export const lineRate = (line: CertifiedTaskLine) => line.rate ?? line.task?.rate ?? 0;

export const grossAmountOf = (lines: CertifiedTaskLine[]) =>
  lines.reduce((sum, line) => sum + lineRate(line) * (Number(line.certified_quantity) || 0), 0);

export const isDeduction = (type?: string | null) => type === 'deduction' || type === '-';

// A "% of Gross" adjustment's amount (web rounds to cents).
export const percentageAmount = (gross: number, percentage: number | string) =>
  Math.round(gross * Number(percentage)) / 100;

// Web re-derives every percentage adjustment's amount in an effect whenever the gross changes;
// mobile derives them wherever the amounts are read (summary, rows, payload).
export const followGross = (adjustments: AdjustmentLine[], gross: number) => {
  let changed = false;
  const next = adjustments.map((adjustment) => {
    if (adjustment.percentage == null) return adjustment;
    const amount = percentageAmount(gross, adjustment.percentage);
    if (amount === Number(adjustment.amount)) return adjustment;
    changed = true;
    return { ...adjustment, amount };
  });
  return changed ? next : adjustments;
};

export const netAdjustmentsOf = (adjustments: AdjustmentLine[]) =>
  adjustments.reduce((sum, adjustment) => {
    const amount = Number(adjustment.amount) || 0;
    return isDeduction(adjustment.type) ? sum - amount : sum + amount;
  }, 0);

// Web toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).
export const twoDecimals = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Web summary figures and the rate field: toLocaleString(undefined, { minimumFractionDigits: 2 }).
export const atLeastTwoDecimals = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2 });

// ---------- Payload ----------

// Web submitForm: both line lists as the backend takes them.
export const certificateLinesPayload = (
  tasks: CertifiedTaskLine[],
  adjustments: AdjustmentLine[]
): Pick<CertificatePayload, 'certified_tasks' | 'adjustments'> => ({
  certified_tasks: tasks.map((item) => ({
    project_subcontract_task_id: item.project_subcontract_task_id ?? item.task?.id,
    remarks: item.remarks,
    certified_quantity: Number(item.certified_quantity),
  })),
  adjustments: adjustments.map((adjustment): AdjustmentPayload => ({
    description: adjustment.description,
    complement_ledger_id: adjustment.complement_ledger_id || adjustment.complement_ledger?.id,
    type: isDeduction(adjustment.type) ? 'deduction' : 'addition',
    amount: Number(adjustment.amount),
    percentage: adjustment.percentage != null ? Number(adjustment.percentage) : null,
  })),
});
