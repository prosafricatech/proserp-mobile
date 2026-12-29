// Port of the data side of live-repo fuelStation/shifts/SaleShiftForm/SaleShiftForm.jsx: the
// form values, getDefaultValues, the yup validationSchema, the request body handleSubmitForm
// builds, the id sync after every save (syncFuelVoucherIdsFromResponse and
// syncPaymentsReceivedIdsFromResponse) and the shift team times (combineDateTime).

import dayjs, { type Dayjs } from 'dayjs';
import * as yup from 'yup';
import type {
  FuelLedger,
  FuelShiftTeam,
  FuelStation,
  ProductSellingPrice,
  SalesShiftDetail,
  SalesShiftPayload,
  SalesShiftSaveResponse,
  ShiftDippingReading,
  ShiftPaymentReceived,
} from '../../../../api/modules/fuelStations/types';
import { dictionary } from '../../../../i18n';
import { calculateMainLedgerAmount } from './shiftMath';

const v = dictionary.fuelStations.shifts.validation;

// ---------- Values ----------

export type ShiftPumpReadingValue = {
  fuel_pump_id: number;
  product_id: number;
  tank_id: number;
  opening: number;
  closing: number;
};

/** A client as a fuel voucher keeps it (web StakeholderSelector's option). */
export type VoucherStakeholder = { id: number | null; name: string; phone?: string | null };

export type ShiftVoucherValue = {
  id?: number;
  stakeholder_id?: number | null;
  stakeholder?: VoucherStakeholder | null;
  expense_ledger_id?: number | null;
  expense_ledger?: FuelLedger | null;
  product_id: number;
  quantity: number;
  amount?: number | null;
  reference?: string | null;
  narration?: string | null;
  fuel_voucher_invoice_id?: number | null;
  invoice_no?: string | null;
};

export type ShiftAdjustmentValue = {
  tank_id: number | null;
  product_id: number;
  quantity: number;
  operator: '+' | '-';
  description: string | null;
};

/** Web keeps '' in a new row until the user picks a ledger and types an amount. */
export type ShiftOtherTransactionValue = {
  ledger_id: number | '' | null;
  amount: number | '';
  narration: string;
};

export type ShiftMainLedger = { id: number; name: string; amount: number };

export type ShiftCashierValue = {
  id: number;
  name: string;
  selected_pumps: number[];
  pump_readings: ShiftPumpReadingValue[];
  fuel_vouchers: ShiftVoucherValue[];
  adjustments: ShiftAdjustmentValue[];
  other_transactions: ShiftOtherTransactionValue[];
  main_ledger: ShiftMainLedger | null;
  /** A number, or '' after the user cleared it (web). */
  collected_amount?: number | '' | null;
  collection_ledger_id?: number | null;
};

/** A payment as the server answers it (with its ledgers) or as the payment form adds it. */
export type ShiftPaymentValue = ShiftPaymentReceived;

export type ShiftFormValues = {
  id?: number;
  submit_type: 'suspend' | 'close';
  sales_outlet_shift_id: number | null;
  shift_start: string | null;
  shift_end: string | null;
  product_prices: ProductSellingPrice[];
  cashiers: ShiftCashierValue[];
  dipping_before: ShiftDippingReading[];
  dipping_after: ShiftDippingReading[];
  /**
   * Web keeps the payments in their own state (paymentItems); here they are form values, so the
   * device draft keeps them with everything else.
   */
  payments_received: ShiftPaymentValue[];
};

// ---------- Defaults (web getDefaultValues) ----------

export function shiftDefaultValues(shift?: SalesShiftDetail): ShiftFormValues {
  if (!shift) {
    return {
      submit_type: 'suspend',
      sales_outlet_shift_id: null,
      shift_start: null,
      shift_end: null,
      cashiers: [],
      dipping_before: [],
      dipping_after: [],
      product_prices: [],
      payments_received: [],
    };
  }

  const cashiers: ShiftCashierValue[] = (shift.cashiers ?? []).map((cashier) => ({
    id: cashier.id,
    name: cashier.name,
    selected_pumps: (cashier.pump_readings ?? []).map((reading) => reading.fuel_pump_id),
    pump_readings: (cashier.pump_readings ?? []).map((reading) => ({
      fuel_pump_id: reading.fuel_pump_id,
      product_id: reading.product_id,
      tank_id: reading.tank_id,
      opening: reading.opening,
      closing: reading.closing,
    })),
    fuel_vouchers: (cashier.fuel_vouchers ?? []).map((voucher) => ({
      id: voucher.id,
      stakeholder_id: voucher.stakeholder_id || voucher.stakeholder?.id,
      stakeholder: voucher.stakeholder || null,
      quantity: voucher.quantity,
      product_id: voucher.product_id,
      expense_ledger: voucher.expense_ledger || null,
      expense_ledger_id: voucher.expense_ledger_id || voucher.expense_ledger?.id,
      reference: voucher.reference,
      narration: voucher.narration,
      // Deviation: web's defaults leave these out, so its invoiced-voucher lock never shows on a
      // saved voucher. Mobile keeps them so the lock works (they are not sent).
      fuel_voucher_invoice_id: voucher.fuel_voucher_invoice_id ?? null,
      invoice_no: voucher.invoice_no ?? null,
    })),
    collected_amount: cashier.collected_amount || 0,
    collection_ledger_id: cashier.collection_ledger_id || null,
    adjustments: (cashier.tank_adjustments ?? []).map((adjustment) => ({
      tank_id: adjustment.tank_id,
      quantity: adjustment.quantity,
      operator: adjustment.operator,
      description: adjustment.description,
      product_id: adjustment.product_id,
    })),
    // Web maps { ledger_id: debit_ledger?.id || id, amount, narration }, then CashReconciliation
    // turns a missing amount into 0 and a missing narration into ''.
    other_transactions: (cashier.other_transactions ?? []).map((transaction) => ({
      ledger_id: transaction.debit_ledger?.id || transaction.id || null,
      amount: transaction.amount || 0,
      narration: transaction.narration || '',
    })),
    main_ledger: cashier.main_ledger
      ? {
          id: cashier.main_ledger.id,
          name: cashier.main_ledger.name,
          amount: cashier.main_ledger.amount,
        }
      : null,
  }));

  return {
    id: shift.id,
    submit_type: shift.status === 'closed' ? 'close' : 'suspend',
    sales_outlet_shift_id: shift.sales_outlet_shift_id,
    shift_start: dayjs(shift.shift_start).toISOString(),
    shift_end: dayjs(shift.shift_end).toISOString(),
    product_prices: (shift.fuel_prices ?? []).map((fuelPrice) => ({
      product_id: fuelPrice.product_id,
      price: fuelPrice.price,
    })),
    cashiers,
    dipping_before: (shift.opening_dipping?.readings ?? []).map((reading) => ({
      id: reading.id,
      reading: reading.reading,
      product_id: reading.product_id,
      tank_id: reading.tank_id,
    })),
    dipping_after: (shift.closing_dipping?.readings ?? []).map((reading) => ({
      id: reading.id,
      reading: reading.reading,
      product_id: reading.product_id,
      tank_id: reading.tank_id,
    })),
    payments_received: [...(shift.payments_received ?? [])],
  };
}

/** Web addCashiers: a cashier picked in "Select Cashiers" starts empty. */
export const newCashier = (id: number, name: string): ShiftCashierValue => ({
  id,
  name,
  selected_pumps: [],
  pump_readings: [],
  fuel_vouchers: [],
  adjustments: [],
  other_transactions: [],
  main_ledger: null,
});

// ---------- Validation (web validationSchema) ----------

const dippingReading = yup.object({
  reading: yup
    .number()
    .required(v.readingRequired)
    .typeError(v.readingNumber)
    .min(0, v.readingNotNegative),
  product_id: yup.number().required(v.productRequired).typeError(v.productNumber),
  tank_id: yup.number().required(v.tankRequired).typeError(v.tankNumber),
});

export const shiftSchema = yup.object({
  sales_outlet_shift_id: yup
    .number()
    .required(v.salesOutletShiftRequired)
    .typeError(v.salesOutletShiftNumber),
  shift_start: yup.string().required(v.startDateRequired).typeError(v.startDateString),
  shift_end: yup
    .string()
    .required(v.endDateRequired)
    .typeError(v.endDateString)
    .test('is-greater', v.endAfterStart, function (value) {
      const { shift_start } = this.parent;
      if (!value || !shift_start) return true;
      const endDate = dayjs(value);
      const startDate = dayjs(shift_start);
      if (!endDate.isValid() || !startDate.isValid()) return true;
      return endDate.isAfter(startDate.add(1, 'minute'));
    }),
  cashiers: yup
    .array()
    .of(
      yup.object({
        id: yup.number().required(v.cashierRequired).typeError(v.cashierRequired),
        name: yup.string(),
        selected_pumps: yup.array().of(yup.number()),
        pump_readings: yup.array().of(
          yup.object({
            fuel_pump_id: yup.number().required(v.fuelPumpRequired).typeError(v.fuelPumpRequired),
            opening: yup
              .number()
              .required(v.openingReadingRequired)
              .typeError(v.openingReadingRequired)
              .min(0, v.openingNotNegative)
              .test('opening-less-than-closing', v.openingNotExceedClosing, function (value) {
                const { closing } = this.parent;
                if (value == null || closing == null) return true;
                return Number(value) <= Number(closing);
              }),
            closing: yup
              .number()
              .required(v.closingReadingRequired)
              .typeError(v.closingReadingRequired)
              .min(0, v.closingNotNegative)
              .test(
                'closing-greater-than-or-equal-to-opening',
                v.closingNotLessThanOpening,
                function (value) {
                  const { opening } = this.parent;
                  if (value == null || opening == null) return true;
                  return Number(value) >= Number(opening);
                }
              ),
            product_id: yup.number().required(v.productRequired).typeError(v.productRequired),
          })
        ),
        fuel_vouchers: yup.array().of(
          yup.object({
            stakeholder_id: yup.number().nullable().typeError(v.stakeholderRequired),
            quantity: yup
              .number()
              .required(v.quantityRequired)
              .typeError(v.quantityRequired2)
              .positive(v.quantityPositive),
            product_id: yup.number().required(v.productRequired).typeError(v.productRequired2),
            expense_ledger_id: yup.number().nullable().typeError(v.expenseLedgerRequired),
            reference: yup.string().nullable(),
            narration: yup.string().nullable(),
          })
        ),
        adjustments: yup.array().of(
          yup.object({
            tank_id: yup.number().nullable().typeError(v.tankRequired2),
            quantity: yup.number().required(v.quantityRequired).typeError(v.quantityRequired2),
            operator: yup.string().required(v.operatorRequired),
            description: yup.string().nullable(),
            product_id: yup.number().required(v.productRequired).typeError(v.productRequired2),
          })
        ),
        other_transactions: yup.array().of(
          yup.object({
            ledger_id: yup.number().required(v.ledgerRequired).typeError(v.ledgerRequired2),
            amount: yup
              .number()
              .required(v.amountRequired)
              .typeError(v.amountRequired2)
              .positive(v.amountPositive),
          })
        ),
        main_ledger: yup
          .object({
            id: yup.number().required(v.mainLedgerRequired).typeError(v.mainLedgerRequired2),
            amount: yup
              .number()
              .typeError(v.mainLedgerAmountRequired)
              .test(
                'not-null-or-empty',
                v.mainLedgerAmountRequired,
                (value) => value !== null && !Number.isNaN(Number(value))
              ),
          })
          .nullable(),
      })
    )
    .required(v.atLeastOneCashier)
    .min(1, v.atLeastOneCashier),
  dipping_before: yup.array().of(dippingReading),
  dipping_after: yup.array().of(dippingReading),
  submit_type: yup.string().oneOf(['suspend', 'close']).required(),
  product_prices: yup
    .array()
    .of(
      yup.object({
        product_id: yup.number().required(v.productRequired).typeError(v.productRequired),
        price: yup
          .number()
          .required(v.priceRequired)
          .typeError(v.priceRequired)
          .positive(v.pricePositive),
      })
    )
    .required(v.productPricesRequired)
    .min(1, v.atLeastOnePrice),
});

// ---------- Shift team times (web combineDateTime) ----------

type TeamTime = { hour: number; minute: number; second: number };

// Web reads a team's time with dayjs(time, 'HH:mm:ss'), which works there because the MUI date
// adapter loads dayjs's customParseFormat plugin. Mobile has no such plugin, so 'HH:mm' and
// 'HH:mm:ss' are read by hand.
export function parseTeamTime(time?: string | null): TeamTime | null {
  if (!time) return null;
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(time.trim());
  if (match) {
    return { hour: Number(match[1]), minute: Number(match[2]), second: Number(match[3] ?? 0) };
  }
  const parsed = dayjs(time);
  return parsed.isValid()
    ? { hour: parsed.hour(), minute: parsed.minute(), second: parsed.second() }
    : null;
}

const atTime = (date: string | Dayjs, time: TeamTime) =>
  dayjs(date).hour(time.hour).minute(time.minute).second(time.second).toISOString();

/** Web: a team with a start time starts on the chosen day at that time. */
export function teamShiftStart(date: string | Dayjs, team?: FuelShiftTeam | null) {
  const start = parseTeamTime(team?.start_time);
  return start ? atTime(date, start) : dayjs(date).toISOString();
}

/**
 * Web: the end follows the team's end time; an end time before the start time ends the shift
 * the next day. Null when the team has no end time (web then leaves the end as it was).
 */
export function teamShiftEnd(start: string | Dayjs, team?: FuelShiftTeam | null) {
  const end = parseTeamTime(team?.end_time);
  if (!end) return null;
  const begin = parseTeamTime(team?.start_time);
  const seconds = (time: TeamTime) => time.hour * 3600 + time.minute * 60 + time.second;
  const nextDay = !!begin && seconds(end) < seconds(begin);
  return atTime(nextDay ? dayjs(start).add(1, 'day') : dayjs(start), end);
}

// ---------- Request body (web handleSubmitForm) ----------

/** Web: what each pump's opening reading becomes, from the previous shift's closings. */
export type LastClosingReadings = Record<number, number>;

/**
 * Web handleSubmitForm's body: adjustments go as tank_adjustments, pumps as numbers, vouchers with
 * their ids and stakeholder / expense ledger ids. Mobile also fills in the main ledger amount the
 * Cash Reconciliation tab shows (web keeps it in the form while that tab is mounted).
 */
export function buildShiftPayload(
  data: ShiftFormValues,
  station: FuelStation,
  submitType: 'suspend' | 'close'
): SalesShiftPayload {
  return {
    ...data,
    submit_type: submitType,
    sales_outlet_shift_id: data.sales_outlet_shift_id as number,
    shift_start: data.shift_start as string,
    shift_end: data.shift_end as string,
    cashiers: data.cashiers.map((cashierValue) => {
      const { adjustments, ...cashier } = cashierValue;
      const mainLedgerAmount = cashier.main_ledger
        ? calculateMainLedgerAmount(cashierValue, station, data.product_prices)
        : undefined;
      return {
        ...cashier,
        tank_adjustments: adjustments || [],
        selected_pumps: (cashier.selected_pumps ?? []).map(Number),
        fuel_vouchers: (cashier.fuel_vouchers ?? []).map((voucher) => ({
          ...(voucher.id ? { id: voucher.id } : {}),
          stakeholder_id: voucher.stakeholder_id ?? voucher.stakeholder?.id ?? null,
          expense_ledger_id: voucher.expense_ledger_id ?? voucher.expense_ledger?.id ?? null,
          product_id: voucher.product_id,
          quantity: voucher.quantity,
          amount: voucher.amount ?? undefined,
          reference: voucher.reference,
          narration: voucher.narration,
        })),
        main_ledger: cashier.main_ledger
          ? { ...cashier.main_ledger, amount: mainLedgerAmount as number }
          : null,
        ...(cashier.main_ledger
          ? { main_ledger_id: cashier.main_ledger.id, main_ledger_amount: mainLedgerAmount }
          : {}),
        collected_amount: cashier.collected_amount ?? null,
        collection_ledger_id: cashier.collection_ledger_id ?? null,
      };
    }),
  };
}

// ---------- Id sync after a save ----------

const voucherStakeholderId = (voucher: Partial<ShiftVoucherValue>) =>
  voucher?.stakeholder_id ?? voucher?.stakeholder?.id ?? '';
const voucherExpenseLedgerId = (voucher: Partial<ShiftVoucherValue>) =>
  voucher?.expense_ledger_id ?? voucher?.expense_ledger?.id ?? '';

/** Web buildSignature: product|ledger|stakeholder|quantity (6 decimals)|reference|narration. */
export const voucherSignature = (voucher: Partial<ShiftVoucherValue>) => {
  const quantity = Number(voucher?.quantity || 0);
  return [
    voucher?.product_id ?? '',
    voucherExpenseLedgerId(voucher),
    voucherStakeholderId(voucher),
    Number.isFinite(quantity) ? quantity.toFixed(6) : '0.000000',
    voucher?.reference ?? '',
    voucher?.narration ?? '',
  ].join('|');
};

/**
 * Web syncFuelVoucherIdsFromResponse: copies the server ids into the cashiers' vouchers (matched
 * by id, else by signature) and appends the server vouchers the form does not hold yet, so the
 * next PUT updates them instead of creating them again. Null when nothing changed.
 */
export function syncVoucherIds(
  cashiers: ShiftCashierValue[],
  response: SalesShiftSaveResponse | null | undefined
): ShiftCashierValue[] | null {
  const serverCashiers = response?.salesShift?.cashiers || response?.cashiers;
  if (!Array.isArray(serverCashiers) || serverCashiers.length === 0) return null;
  if (!Array.isArray(cashiers) || cashiers.length === 0) return null;

  let changed = false;
  const updated = cashiers.map((cashier) => {
    const serverCashier = serverCashiers.find((item) => Number(item?.id) === Number(cashier?.id));
    if (!serverCashier) return cashier;

    const localVouchers = Array.isArray(cashier?.fuel_vouchers) ? cashier.fuel_vouchers : [];
    const serverVouchers = (
      Array.isArray(serverCashier?.fuel_vouchers) ? serverCashier.fuel_vouchers : []
    ) as ShiftVoucherValue[];
    if (serverVouchers.length === 0) return cashier;

    if (localVouchers.length === 0) {
      changed = true;
      return { ...cashier, fuel_vouchers: serverVouchers };
    }

    const used = new Set<number | undefined>();
    let idChanged = false;
    const merged = localVouchers.map((localVoucher) => {
      let match: ShiftVoucherValue | undefined;
      if (localVoucher?.id) {
        match = serverVouchers.find((item) => Number(item?.id) === Number(localVoucher.id));
      }
      if (!match) {
        const signature = voucherSignature(localVoucher);
        match = serverVouchers.find(
          (item) => !used.has(item?.id) && voucherSignature(item) === signature
        );
      }
      if (match?.id) {
        used.add(match.id);
        if (Number(localVoucher?.id) !== Number(match.id)) idChanged = true;
        return { ...localVoucher, id: match.id };
      }
      return localVoucher;
    });

    // Web guard: append server vouchers the form does not hold yet.
    const missing = serverVouchers.filter((item) => !used.has(item?.id));
    if (idChanged || missing.length > 0) changed = true;
    return { ...cashier, fuel_vouchers: missing.length > 0 ? [...merged, ...missing] : merged };
  });

  return changed ? updated : null;
}

/** Web buildPaymentSignature: debit|credit|amount (6 decimals)|narration. */
export const paymentSignature = (payment: Partial<ShiftPaymentValue>) => {
  const amount = Number(payment?.amount || 0);
  return [
    payment?.debit_ledger_id ?? '',
    payment?.credit_ledger_id ?? '',
    Number.isFinite(amount) ? amount.toFixed(6) : '0.000000',
    payment?.narration ?? '',
  ].join('|');
};

/**
 * Web syncPaymentsReceivedIdsFromResponse: copies the server ids into the payments received
 * (matched by id, else by signature). Unlike vouchers, nothing is appended. Null when nothing
 * changed.
 */
export function syncPaymentIds(
  payments: ShiftPaymentValue[],
  response: SalesShiftSaveResponse | null | undefined
): ShiftPaymentValue[] | null {
  const serverPayments = response?.salesShift?.payments_received || response?.payments_received;
  if (!Array.isArray(serverPayments) || serverPayments.length === 0) return null;
  if (!Array.isArray(payments) || payments.length === 0) return null;

  const used = new Set<number | undefined>();
  let changed = false;
  const merged = payments.map((localPayment) => {
    let match: ShiftPaymentReceived | undefined;
    if (localPayment?.id) {
      match = serverPayments.find((item) => Number(item?.id) === Number(localPayment.id));
    }
    if (!match) {
      const signature = paymentSignature(localPayment);
      match = serverPayments.find(
        (item) => !used.has(item?.id) && paymentSignature(item) === signature
      );
    }
    if (match?.id) {
      used.add(match.id);
      if (Number(localPayment?.id) !== Number(match.id)) {
        changed = true;
        return { ...localPayment, id: match.id };
      }
    }
    return localPayment;
  });

  return changed ? merged : null;
}
