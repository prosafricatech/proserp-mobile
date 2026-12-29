// Port of what live-repo SaleShiftForm.jsx reads from the server while a shift is filled:
// - the previous shift (retrieveLastShiftReadings): its closing pump readings open this shift's
//   pumps, and its closing dipping becomes this shift's opening dipping, locked;
// - the selling prices at the shift start (retrieveProductPrices), shown read only;
// - for a new shift, the duplicate heads-up (checkDuplicateShift, 400 ms after the period
//   changes): a shift already recorded for the team and period hides the rest of the form.
// Web calls these imperatively; here they are queries (the first two saved on the device), and
// their answers are written into the form once per answer, like web's setValue calls.
//
// Mobile (decision D3): a draft restored from the device, or a new shift changed offline, keeps
// the prices and openings it was filled with. Before its first save, recheck() asks the server
// again and reports what changed, so nothing is sent on stale figures.

import { useQuery, useQueryClient } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useEffect, useMemo, useRef } from 'react';
import { type UseFormReturn, useWatch } from 'react-hook-form';
import { salesShiftsApi } from '../../../../api/modules/fuelStations/salesShifts/services';
import { stationsApi } from '../../../../api/modules/fuelStations/stations/services';
import type {
  FuelStation,
  ProductSellingPrice,
  SalesShiftDetail,
  ShiftPredecessor,
  StationShiftsParams,
} from '../../../../api/modules/fuelStations/types';
import { useAuth } from '../../../../auth/AuthProvider';
import { useDebouncedValue } from '../../../../components/form/pickers/PickerField';
import { dictionary, format } from '../../../../i18n';
import { fuelKeys } from '../../fuelQueries';
import {
  isUnavailableOffline,
  useProductsSellingPrices,
  useShiftPredecessor,
} from '../../shared/fuelReferenceQueries';
import type { LastClosingReadings, ShiftFormValues } from './shiftForm';

const t = dictionary.fuelStations.shifts;

const SET = { shouldValidate: true, shouldDirty: true } as const;
const NO_PRICES: ProductSellingPrice[] = [];

/** Web retrieveLastShiftReadings: each pump's closing reading in the previous shift, or null. */
export function closingReadingsOf(
  predecessor: ShiftPredecessor | null | undefined
): LastClosingReadings | null {
  const readings: LastClosingReadings = {};
  (predecessor?.cashiers ?? [])
    .flatMap((cashier) => cashier.pump_readings ?? [])
    .forEach((reading) => {
      readings[reading.fuel_pump_id] = reading.closing;
    });
  return Object.keys(readings).length > 0 ? readings : null;
}

/**
 * Web PumpReadings: a picked pump whose readings are both 0 opens with the previous shift's
 * closing reading.
 */
function syncZeroOpenings(form: UseFormReturn<ShiftFormValues>, closings: LastClosingReadings) {
  (form.getValues('cashiers') ?? []).forEach((cashier, index) => {
    const selected = cashier.selected_pumps ?? [];
    let changed = false;
    const readings = (cashier.pump_readings ?? []).map((reading) => {
      if (!selected.includes(reading.fuel_pump_id)) return reading;
      const bothZero = Number(reading.opening || 0) === 0 && Number(reading.closing || 0) === 0;
      const last = closings[reading.fuel_pump_id];
      if (!bothZero || last === undefined || last === null) return reading;
      if (Number(last) === Number(reading.opening || 0)) return reading;
      changed = true;
      return { ...reading, opening: Number(last) };
    });
    if (changed) form.setValue(`cashiers.${index}.pump_readings`, readings, SET);
  });
}

const shown = (value: number | null | undefined) =>
  value === undefined || value === null ? '-' : value.toLocaleString();

export type RecheckResult =
  { status: 'clean' } | { status: 'changed'; lines: string[] } | { status: 'failed' };

type Applied = { key: string; data: unknown };

type Options = {
  form: UseFormReturn<ShiftFormValues>;
  station: FuelStation;
  /** The shift being edited. */
  shift?: SalesShiftDetail;
};

export function useShiftServerData({ form, station, shift }: Options) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const { control, getValues, setValue } = form;
  const formId = useWatch({ control, name: 'id' });
  const teamId = useWatch({ control, name: 'sales_outlet_shift_id' });
  const shiftStart = useWatch({ control, name: 'shift_start' });
  const shiftEnd = useWatch({ control, name: 'shift_end' });

  // Web: the fuels of the station's pumps (the key sorts them, so this does too).
  const productIds = useMemo(
    () =>
      Array.from(new Set((station.fuel_pumps ?? []).map((pump) => pump.product_id))).sort(
        (a, b) => a - b
      ),
    [station.fuel_pumps]
  );

  // Web asks for an edited shift's prices at its shift_start as the server sent it, until the
  // user picks another start (then at the picked start, as an ISO string).
  const initialStart = shift ? dayjs(shift.shift_start).toISOString() : null;
  const asAtOf = (start: string | null | undefined) =>
    shift && start === initialStart ? shift.shift_start : (start ?? null);
  const predecessorKeyOf = (start: string | null | undefined) =>
    JSON.stringify([station.id, start ?? null]);
  const pricesKeyOf = (start: string | null | undefined) =>
    JSON.stringify([productIds, asAtOf(start)]);

  // ---------- Queries ----------

  const predecessorQuery = useShiftPredecessor(station.id, shiftStart);
  const pricesQuery = useProductsSellingPrices(productIds, station.id, asAtOf(shiftStart));

  const predecessor = predecessorQuery.data;
  const lastClosingReadings = useMemo(() => closingReadingsOf(predecessor), [predecessor]);
  // Web isOpeningDippingLocked.
  const openingDippingLocked = (predecessor?.closing_dipping?.readings?.length ?? 0) > 0;
  // Web empties the prices when the call fails.
  const prices = pricesQuery.data ?? (pricesQuery.isError ? NO_PRICES : undefined);

  // ---------- Writing the answers into the form ----------

  // What was written last, per answer; a restored draft keeps its own values until rechecked.
  const applied = useRef<{ predecessor: Applied | null; prices: Applied | null }>({
    predecessor: null,
    prices: null,
  });
  const needsRecheck = useRef(false);

  const predecessorKey = predecessorKeyOf(shiftStart);
  const pricesKey = pricesKeyOf(shiftStart);
  // Deviation: web writes the previous shift's closing dipping over an edited shift's own
  // opening dipping (until the Dipping tab puts it back); mobile keeps the shift's own.
  const keepOwnOpeningDipping = !!shift?.opening_dipping;

  useEffect(() => {
    if (predecessor === undefined) return;
    const entry = applied.current.predecessor;
    if (entry?.key === predecessorKey && (entry.data === predecessor || needsRecheck.current)) {
      return;
    }
    applied.current.predecessor = { key: predecessorKey, data: predecessor };

    const readings = predecessor?.closing_dipping?.readings;
    if (Array.isArray(readings) && !keepOwnOpeningDipping) {
      setValue(
        'dipping_before',
        readings.map((reading) => ({
          reading: reading.reading,
          product_id: reading.product_id,
          tank_id: reading.tank_id,
        })),
        SET
      );
    }
    const closings = closingReadingsOf(predecessor);
    if (closings) syncZeroOpenings(form, closings);
  }, [form, keepOwnOpeningDipping, predecessor, predecessorKey, setValue]);

  useEffect(() => {
    if (prices === undefined) return;
    const entry = applied.current.prices;
    if (entry?.key === pricesKey && (entry.data === prices || needsRecheck.current)) return;
    applied.current.prices = { key: pricesKey, data: prices };
    setValue(
      'product_prices',
      prices.map(({ product_id, price }) => ({ product_id, price })),
      SET
    );
  }, [prices, pricesKey, setValue]);

  // ---------- Duplicate heads-up (new shifts) ----------

  const duplicateInput = useDebouncedValue(
    JSON.stringify([shiftStart ?? null, shiftEnd ?? null, teamId ?? null]),
    400
  );
  // Deviation: web keeps checking after the first save of a new shift (and then finds that
  // shift itself when the period changes); mobile stops once the form has an id.
  const duplicateParams = useMemo<StationShiftsParams | null>(() => {
    const [start, end, team] = JSON.parse(duplicateInput) as [
      string | null,
      string | null,
      number | null,
    ];
    if (formId || shift?.id || !start || !end || !team) return null;
    return {
      stationId: station.id,
      sales_outlet_shift_id: team,
      status: 'All',
      from: start,
      to: end,
      limit: 1,
    };
  }, [duplicateInput, formId, shift?.id, station.id]);

  const duplicatesQuery = useQuery({
    queryKey: fuelKeys.salesShifts.duplicates(organizationId, duplicateParams ?? undefined),
    queryFn: () => salesShiftsApi.list(duplicateParams as StationShiftsParams),
    enabled: !!duplicateParams && organizationId != null,
  });
  // Web ignores a failed check.
  const duplicateWarning = !!duplicateParams && (duplicatesQuery.data?.data ?? []).length > 0;

  // ---------- Device drafts (mobile) ----------

  /** After a draft is restored: keep its values until recheck(). */
  const markRestored = () => {
    const start = getValues('shift_start');
    needsRecheck.current = true;
    applied.current = {
      predecessor: { key: predecessorKeyOf(start), data: undefined },
      prices: { key: pricesKeyOf(start), data: undefined },
    };
  };

  /** A change made offline to a shift not yet on the server: recheck before sending it. */
  const markOfflineChange = () => {
    if (!getValues('id')) needsRecheck.current = true;
  };

  /**
   * Asks the server for the previous shift and the prices again and compares them with the
   * form: prices always, pump openings and the opening dipping for a new shift. Differences are
   * written into the form and listed, so the user sees them before anything is sent.
   */
  const recheck = async (): Promise<RecheckResult> => {
    const values = getValues();
    const start = values.shift_start;
    const asAt = asAtOf(start);

    let freshPredecessor: ShiftPredecessor | null = null;
    let freshPrices: ProductSellingPrice[] | null = null;
    try {
      [freshPredecessor, freshPrices] = await Promise.all([
        start
          ? queryClient.fetchQuery({
              queryKey: fuelKeys.salesShifts.predecessor(organizationId, station.id, start),
              queryFn: () => stationsApi.shiftPredecessor(station.id, start),
              staleTime: 0,
            })
          : Promise.resolve(null),
        productIds.length > 0 && asAt
          ? queryClient.fetchQuery({
              queryKey: fuelKeys.salesShifts.sellingPrices(
                organizationId,
                station.id,
                productIds,
                asAt
              ),
              queryFn: () =>
                salesShiftsApi.productsSellingPrices({
                  product_ids: productIds,
                  sales_outlet_id: station.id,
                  as_at: asAt,
                }),
              staleTime: 0,
            })
          : Promise.resolve(null),
      ]);
    } catch {
      return { status: 'failed' };
    }

    const lines: string[] = [];
    const productName = (id: number) =>
      station.products?.find((product) => product.id === id)?.name ??
      format(t.messages.product, { id });

    // Prices.
    if (freshPrices) {
      const current = values.product_prices ?? [];
      const ids = new Set([...current, ...freshPrices].map((price) => price.product_id));
      ids.forEach((id) => {
        const from = current.find((price) => price.product_id === id)?.price;
        const to = freshPrices?.find((price) => price.product_id === id)?.price;
        if (from !== to) {
          lines.push(
            format(t.mobile.recheckPrice, {
              product: productName(id),
              from: shown(from),
              to: shown(to),
            })
          );
        }
      });
      if (lines.length > 0) setValue('product_prices', freshPrices, SET);
    }

    // Openings and the opening dipping, for a shift not yet on the server.
    if (!values.id && start) {
      const closings = closingReadingsOf(freshPredecessor) ?? {};
      (values.cashiers ?? []).forEach((cashier, index) => {
        let changed = false;
        const readings = (cashier.pump_readings ?? []).map((reading) => {
          const last = closings[reading.fuel_pump_id];
          if (!(cashier.selected_pumps ?? []).includes(reading.fuel_pump_id)) return reading;
          if (last === undefined || Number(reading.opening) === Number(last)) return reading;
          const pump =
            station.fuel_pumps?.find((item) => item.id === reading.fuel_pump_id)?.name ??
            format(t.messages.pump, { id: reading.fuel_pump_id });
          lines.push(
            format(t.mobile.recheckOpening, {
              cashier: cashier.name,
              pump,
              from: shown(reading.opening),
              to: shown(last),
            })
          );
          changed = true;
          return { ...reading, opening: Number(last) };
        });
        if (changed) setValue(`cashiers.${index}.pump_readings`, readings, SET);
      });

      const freshDipping = freshPredecessor?.closing_dipping?.readings;
      if (Array.isArray(freshDipping) && !keepOwnOpeningDipping) {
        const current = values.dipping_before ?? [];
        const tankIds = new Set([...current, ...freshDipping].map((reading) => reading?.tank_id));
        let dippingChanged = false;
        tankIds.forEach((tankId) => {
          const from = current.find((reading) => reading?.tank_id === tankId)?.reading;
          const to = freshDipping.find((reading) => reading.tank_id === tankId)?.reading;
          if (from === to) return;
          dippingChanged = true;
          const tank =
            station.tanks?.find((item) => item.id === tankId)?.name ??
            format(t.labels.tankId, { id: tankId });
          lines.push(format(t.mobile.recheckDipping, { tank, from: shown(from), to: shown(to) }));
        });
        if (dippingChanged) {
          setValue(
            'dipping_before',
            freshDipping.map((reading) => ({
              reading: reading.reading,
              product_id: reading.product_id,
              tank_id: reading.tank_id,
            })),
            SET
          );
        }
      }
    }

    applied.current = {
      predecessor: start
        ? { key: predecessorKeyOf(start), data: freshPredecessor }
        : applied.current.predecessor,
      prices: freshPrices ? { key: pricesKeyOf(start), data: freshPrices } : applied.current.prices,
    };
    needsRecheck.current = false;
    return lines.length > 0 ? { status: 'changed', lines } : { status: 'clean' };
  };

  return {
    lastClosingReadings,
    openingDippingLocked,
    duplicateWarning,
    /** Web's prices or previous shift are needed but not saved on the device (offline). */
    unavailableOffline: isUnavailableOffline(predecessorQuery) || isUnavailableOffline(pricesQuery),
    needsRecheck: () => needsRecheck.current,
    markRestored,
    markOfflineChange,
    recheck,
  };
}
