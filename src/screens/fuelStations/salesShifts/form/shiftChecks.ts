// Port of the checks in live-repo SaleShiftForm.jsx's handleSubmitForm and handleInvalidSubmit
// that run besides the yup schema: prices for every fuel, at least one cashier, what closing a
// shift needs, a pump per cashier, vouchers within the pumped litres, and the readings message
// shown when the schema fails. Each returns the message to show, or null when all is well.

import type { FuelStation } from '../../../../api/modules/fuelStations/types';
import { dictionary, format } from '../../../../i18n';
import type { ShiftCashierValue, ShiftFormValues } from './shiftForm';

const m = dictionary.fuelStations.shifts.messages;

const isBlank = (value: unknown) =>
  value === undefined || value === null || value === '' || Number.isNaN(Number(value));

/** Web: every fuel of the station needs a price at the shift start. */
export function missingPricesMessage(data: ShiftFormValues, station: FuelStation) {
  const priced = (data.product_prices ?? []).map((price) => price.product_id);
  const missing = (station.products ?? []).filter((product) => !priced.includes(product.id));
  if (missing.length === 0) return null;
  return format(m.missingPrices, { names: missing.map((product) => product.name).join(', ') });
}

/**
 * Web, when closing the shift: each cashier needs a collected amount, a collection ledger and a
 * main ledger with its amount. One line per kind of gap, naming the cashiers.
 */
export function closeShiftMessage(cashiers: ShiftCashierValue[]) {
  const gaps = cashiers.map((cashier) => ({
    name: cashier.name,
    collected: isBlank(cashier.collected_amount),
    ledger: isBlank(cashier.collection_ledger_id),
    mainLedger: !cashier.main_ledger || isBlank(cashier.main_ledger.id),
    mainLedgerAmount: !!cashier.main_ledger && isBlank(cashier.main_ledger.amount),
  }));
  const names = (key: 'collected' | 'ledger' | 'mainLedger' | 'mainLedgerAmount') =>
    gaps
      .filter((gap) => gap[key])
      .map((gap) => gap.name)
      .join(', ');

  const rows = [
    names('collected') && format(m.fillCollectedAmount, { names: names('collected') }),
    names('ledger') && format(m.selectCollectionLedger, { names: names('ledger') }),
    names('mainLedger') && format(m.fillMainLedgerInfo, { names: names('mainLedger') }),
    names('mainLedgerAmount') &&
      format(m.fillMainLedgerAmount, { names: names('mainLedgerAmount') }),
  ].filter(Boolean);
  return rows.length > 0 ? rows.join('\n') : null;
}

/** Web: every cashier needs at least one pump. */
export function cashiersWithoutPumpsMessage(cashiers: ShiftCashierValue[]) {
  const withoutPumps = cashiers.filter(
    (cashier) => !cashier.selected_pumps || cashier.selected_pumps.length === 0
  );
  if (withoutPumps.length === 0) return null;
  return format(m.cashiersNeedPump, {
    names: withoutPumps.map((cashier) => cashier.name).join(', '),
  });
}

/**
 * Web: per cashier and fuel, the vouchers' litres may not exceed the litres pumped (closing less
 * opening, never below 0). The first excess found is reported.
 * Web counts every voucher here, the 'Calibration/Internal use' ones included.
 */
export function voucherQuantityMessage(cashiers: ShiftCashierValue[], station: FuelStation) {
  for (const cashier of cashiers ?? []) {
    const pumped = new Map<number, number>();
    const vouchered = new Map<number, number>();

    (cashier?.pump_readings ?? []).forEach((reading) => {
      const productId = Number(reading?.product_id);
      if (!Number.isFinite(productId)) return;
      const quantity = Math.max(Number(reading?.closing || 0) - Number(reading?.opening || 0), 0);
      pumped.set(productId, (pumped.get(productId) || 0) + quantity);
    });

    (cashier?.fuel_vouchers ?? []).forEach((voucher) => {
      const productId = Number(voucher?.product_id);
      if (!Number.isFinite(productId)) return;
      const quantity = Number(voucher?.quantity || 0);
      if (!Number.isFinite(quantity) || quantity <= 0) return;
      vouchered.set(productId, (vouchered.get(productId) || 0) + quantity);
    });

    for (const [productId, voucherQty] of vouchered.entries()) {
      const pumpQty = pumped.get(productId) || 0;
      if (voucherQty > pumpQty + 1e-9) {
        const product =
          station.products?.find((item) => Number(item?.id) === productId)?.name ||
          format(m.product, { id: productId });
        const cashierName = cashier?.name || format(m.cashier, { id: cashier?.id ?? '' });
        return format(m.voucherQtyExceeds, {
          voucherQty,
          product,
          cashier: cashierName,
          pumpQty,
        });
      }
    }
  }
  return null;
}

/**
 * Web handleInvalidSubmit: name up to three pumps whose closing is below the opening, else ask
 * to review the required fields.
 */
export function invalidSubmitMessage(data: ShiftFormValues, station: FuelStation) {
  const invalid: string[] = [];
  (data?.cashiers ?? []).forEach((cashier) => {
    (cashier?.pump_readings ?? []).forEach((reading) => {
      const opening = Number(reading?.opening);
      const closing = Number(reading?.closing);
      if (Number.isFinite(opening) && Number.isFinite(closing) && closing < opening) {
        const pump =
          station.fuel_pumps?.find((item) => item.id === reading?.fuel_pump_id)?.name ||
          format(m.pump, { id: reading?.fuel_pump_id });
        invalid.push(`${cashier?.name || m.cashierDefault} - ${pump}`);
      }
    });
  });

  if (invalid.length === 0) return m.reviewRequiredFields;
  return format(m.checkPumpReadings, {
    examples: invalid.slice(0, 3).join(', '),
    suffix: invalid.length > 3 ? format(m.andMore, { count: invalid.length - 3 }) : '',
  });
}
