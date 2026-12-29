import * as yup from 'yup';
import type {
  Requisition,
  RequisitionAdditionalCost,
  RequisitionApproval,
  RequisitionItem,
} from '../../../../api/modules/processApproval/requisitions/services';
import { dictionary } from '../../../../i18n';

// Pure state helpers ported from live-repo listItem/tabs/form/ApprovalForm.tsx.

export type ApprovalSplit = {
  credit_ledger_id: number | null;
  ledger?: { id?: number; name?: string };
  quantity: number | null;
  rate: number | null;
  amount?: number | null;
  remarks?: string;
};

export type ApprovalProductLine = RequisitionItem;
export type ApprovalLedgerLine = RequisitionItem & { splits: ApprovalSplit[] };
export type ApprovalCostLine = RequisitionAdditionalCost;

export type ApprovalFlags = {
  isPurchase: boolean;
  isPayment: boolean;
  isMaterial: boolean;
  isImprest: boolean;
  isLeave: boolean;
};

export const approvalFlags = (requisition: Requisition): ApprovalFlags => {
  const type = String(requisition.approval_chain?.process_type ?? '').toLowerCase();
  return {
    isPurchase: type === 'purchase',
    isPayment: type === 'payment',
    isMaterial: type === 'material',
    isImprest: type === 'imprest',
    isLeave: type === 'leave_request',
  };
};

const sourceItems = (requisition: Requisition, approval?: RequisitionApproval) =>
  approval?.items || requisition.items || [];

// getInitialProductItems(): approval lines point back at their requisition line.
// WEB-QUIRK: vendors always get stakeholder_id = vendor.id, as web maps them.
export const initialProductItems = (
  requisition: Requisition,
  approval?: RequisitionApproval
): ApprovalProductLine[] =>
  sourceItems(requisition, approval).map((item) => ({
    ...item,
    id: item.requisition_product?.id || item.id,
    product: item.product || item.requisition_product?.product,
    vendors: item.vendors?.map((vendor) => ({ ...vendor, stakeholder_id: vendor.id! })),
    quantity: item.quantity || 0,
    rate: item.rate || 0,
    remarks: item.remarks || '',
    fulfillment_type: item.fulfillment_type || 'PURCHASE',
    store_id: item.store_id || null,
    store: item.store || null,
    stock_balances: item.stock_balances || [],
  }));

const toSplit = (split: RequisitionItem): ApprovalSplit => ({
  credit_ledger_id: split.credit_ledger_id ?? null,
  ledger: split.credit_ledger,
  quantity: split.quantity || 0,
  rate: split.rate || 0,
  amount: (split.quantity || 0) * (split.rate || 0),
  remarks: split.remarks || '',
});

// getInitialLedgerItems(): a saved approval stores splits as extra lines with a
// credit_ledger_id; group them back under their requisition ledger line.
export const initialLedgerItems = (
  requisition: Requisition,
  approval?: RequisitionApproval
): ApprovalLedgerLine[] => {
  const items = sourceItems(requisition, approval);
  if (!approval) {
    return items.map((item) => ({
      ...item,
      id: item.requisition_ledger_item?.id || item.id,
      ledger: item.ledger || item.requisition_ledger_item?.ledger,
      measurement_unit: item.measurement_unit || item.requisition_ledger_item?.measurement_unit,
      quantity: item.quantity || 0,
      rate: item.rate || 0,
      remarks: item.remarks || '',
      relatable: item.relatable || null,
      relatable_type: item.relatable_type || null,
      splits: [],
    }));
  }

  const groups = new Map<number | undefined, RequisitionItem[]>();
  items.forEach((item) => {
    const parentId = item.requisition_ledger_item?.id || item.requisition_ledger_item_id;
    groups.set(parentId, [...(groups.get(parentId) ?? []), item]);
  });

  const result: ApprovalLedgerLine[] = [];
  groups.forEach((group) => {
    const splitItems = group.filter((item) => item.credit_ledger_id);
    // The main line has no credit ledger; without one, the first split stands in for it.
    const main = group.find((item) => !item.credit_ledger_id) ?? splitItems[0];
    if (!main) return;
    result.push({
      id: main.requisition_ledger_item?.id || main.id,
      ledger: main.requisition_ledger_item?.ledger || main.ledger,
      measurement_unit: main.measurement_unit || main.requisition_ledger_item?.measurement_unit,
      quantity: main.quantity || 0,
      rate: main.rate || 0,
      remarks: main.remarks || '',
      relatable: main.relatable || null,
      relatable_type: main.relatable_type || null,
      splits: splitItems.map(toSplit),
    });
  });
  return result;
};

export const initialAdditionalCosts = (
  requisition: Requisition,
  approval?: RequisitionApproval
): ApprovalCostLine[] =>
  (approval?.additional_costs || requisition.additional_costs || []).map((cost) => ({
    ...cost,
    id: cost.requisition_additional_cost?.id || cost.requisition_additional_cost_id || cost.id,
    amount: Number(cost.amount || 0),
    exchange_rate: Number(cost.exchange_rate || 1),
    credit_ledger_name: cost.credit_ledger_name || cost.ledger?.name || cost.name || '',
    currency_id: cost.currency_id || cost.currency?.id,
  }));

const splitAmount = (split: ApprovalSplit) =>
  Number(split.amount || 0) || Number(split.quantity || 0) * Number(split.rate || 0);

// approvalDisplayValue: ledger lines plus splits, or products + VAT + additional costs.
export const approvalGrandTotal = (
  flags: ApprovalFlags,
  products: ApprovalProductLine[],
  ledgers: ApprovalLedgerLine[],
  costs: ApprovalCostLine[]
) => {
  if (!flags.isPurchase && !flags.isMaterial) {
    return ledgers.reduce(
      (sum, item) =>
        sum +
        Number(item.quantity || 0) * Number(item.rate || 0) +
        item.splits.reduce((splitSum, split) => splitSum + splitAmount(split), 0),
      0
    );
  }
  const lines = products.reduce(
    (sum, item) => sum + Number(item.quantity || 0) * Number(item.rate || 0),
    0
  );
  const vat = products.reduce(
    (sum, item) =>
      sum +
      Number(item.quantity || 0) * Number(item.rate || 0) * Number(item.vat_percentage || 0) * 0.01,
    0
  );
  const additional = costs.reduce((sum, cost) => sum + Number(cost.amount || 0), 0);
  return lines + vat + additional;
};

// The values web's useEffect copies into the form for validation and submission.
export const productItemsPayload = (flags: ApprovalFlags, items: ApprovalProductLine[]) =>
  items.map((item) => ({
    requisition_product_item_id: item.id,
    vat_percentage: item.vat_percentage,
    quantity: item.quantity,
    rate: item.rate,
    remarks: item.remarks,
    vendors: flags.isMaterial ? undefined : item.vendors,
    fulfillment_type: item.fulfillment_type,
    store_id: item.store_id,
  }));

export const additionalCostsPayload = (costs: ApprovalCostLine[]) =>
  costs.map((cost) => ({
    requisition_additional_cost_id: cost.id,
    ledger_id: cost.ledger_id || cost.ledger?.id,
    credit_ledger_name: cost.credit_ledger_name || cost.name,
    currency_id: cost.currency_id || cost.currency?.id,
    exchange_rate: Number(cost.exchange_rate || 1),
    reference: cost.reference,
    amount: Number(cost.amount || 0),
  }));

export const ledgerItemsForValidation = (items: ApprovalLedgerLine[]) =>
  items.map((item) => ({
    requisition_ledger_item_id: item.id,
    credit_ledger_id: null,
    quantity: item.quantity,
    rate: item.rate,
    remarks: item.remarks,
    measurement_unit_id: item.measurement_unit?.id,
    splits: item.splits.map((split) => ({
      credit_ledger_id: split.credit_ledger_id,
      quantity: split.quantity,
      rate: split.rate,
      amount: split.amount,
      remarks: split.remarks,
    })),
  }));

// flattenLedgerItems(): the backend wants every split as its own line.
export const flattenLedgerItems = (items: ReturnType<typeof ledgerItemsForValidation>) =>
  items.flatMap((item) => [
    {
      requisition_ledger_item_id: item.requisition_ledger_item_id,
      credit_ledger_id: null,
      quantity: item.quantity,
      rate: item.rate,
      remarks: item.remarks,
      measurement_unit_id: item.measurement_unit_id,
    },
    ...item.splits.map((split) => ({
      requisition_ledger_item_id: item.requisition_ledger_item_id,
      credit_ledger_id: split.credit_ledger_id,
      quantity: split.quantity,
      rate: split.rate,
      remarks: split.remarks,
      measurement_unit_id: item.measurement_unit_id,
      is_split: true,
    })),
  ]);

const v = dictionary.processApproval.form.approval.validation;

// Web validationSchema, rule for rule.
export const approvalSchema = (
  flags: ApprovalFlags,
  isFinal: boolean,
  hasImprestFulfillment: boolean
) => {
  const requiredPositive = (message: string, positive = message, type = message) =>
    yup.number().typeError(type).required(message).positive(positive);

  return yup.object({
    approval_date: yup.string().typeError(v.approvalDate).required(v.approvalDate),
    date_required: yup.string().nullable(),
    product_items:
      flags.isPurchase || flags.isMaterial
        ? yup.array().of(
            yup.object({
              fulfillment_type: flags.isMaterial
                ? yup.string().required(v.fulfillmentType).oneOf(['STOCK', 'PURCHASE', 'IMPREST'])
                : yup.string().nullable(),
              store_id: flags.isMaterial
                ? yup
                    .number()
                    .nullable()
                    .when('fulfillment_type', {
                      is: 'STOCK',
                      then: (schema) => schema.typeError(v.storeForStock).required(v.storeForStock),
                    })
                : yup.number().nullable(),
              rate: flags.isMaterial
                ? yup
                    .number()
                    .nullable()
                    .when('fulfillment_type', {
                      is: (value: string) => value === 'PURCHASE' || value === 'IMPREST',
                      then: (schema) => schema.typeError(v.rate).required(v.rate).positive(v.rate),
                    })
                : isFinal
                  ? requiredPositive(v.rateFinal)
                  : yup.number().nullable(),
              quantity:
                isFinal || flags.isMaterial
                  ? requiredPositive(v.quantity)
                  : yup.number().nullable(),
            })
          )
        : yup.array().nullable(),
    imprest_ledger_id: yup
      .number()
      .nullable()
      .test(
        'material-imprest-ledger',
        v.imprestLedgerForMaterial,
        (value) => !(flags.isMaterial && hasImprestFulfillment) || !!value
      ),
    additional_costs: flags.isPurchase
      ? yup.array().of(yup.object({ amount: requiredPositive(v.amount) }))
      : yup.array().nullable(),
    ledger_items:
      !flags.isPurchase && !flags.isMaterial && !flags.isLeave
        ? yup.array().of(
            yup.object({
              rate: requiredPositive(v.rate),
              quantity: requiredPositive(v.quantity),
              splits: yup.array().of(
                yup.object({
                  credit_ledger_id: yup.number().nullable().required(v.ledger),
                  quantity: requiredPositive(v.quantity, v.quantityPositive, v.quantityNumber),
                  rate: requiredPositive(v.rate, v.ratePositive, v.rateNumber),
                })
              ),
            })
          )
        : yup.array().nullable(),
  });
};

// Validation errors keyed by path, e.g. "ledger_items[0].splits[1].rate".
export type ApprovalErrors = Record<string, string>;

export const collectErrors = (error: unknown): ApprovalErrors => {
  if (!(error instanceof yup.ValidationError)) return {};
  const errors: ApprovalErrors = {};
  (error.inner.length ? error.inner : [error]).forEach((issue) => {
    if (issue.path && !errors[issue.path]) errors[issue.path] = issue.message;
  });
  return errors;
};
