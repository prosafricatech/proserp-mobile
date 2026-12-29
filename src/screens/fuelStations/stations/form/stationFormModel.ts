// Port of the form model of live-repo fuelStation/Stations/StationForm.tsx: its yup schema
// (getValidationSchema), the starting values of a new or an edited station, the rows its Add
// buttons append, and the body it sends (POST /fuel-stations/stations, PUT …/stations/{id}).

import dayjs from 'dayjs';
import * as yup from 'yup';
import type { FuelStation, FuelStationPayload } from '../../../../api/modules/fuelStations/types';
import { dictionary } from '../../../../i18n';

const v = dictionary.fuelStations.stations.validation;

// ---------- Values ----------

export type ShiftValues = {
  id?: number;
  name: string;
  /** HH:mm (a saved shift may hold HH:mm:ss; it is sent back as it is unless it is picked). */
  start_time: string;
  end_time: string;
  description: string;
};

export type CashierValues = {
  id?: number;
  name: string;
  ledger_ids: number[];
  description: string;
};

export type FuelPumpValues = {
  id?: number;
  name: string;
  /** '' until a fuel is picked, like web. */
  product_id: number | '';
  /** '' until a tank is picked, like web. */
  tank_id: number | '';
};

export type StationFormValues = {
  name: string;
  address: string;
  /** Web keeps the ids only (user_ids); mobile keeps the names too for the picker's chips. */
  users: { id: number; name: string }[];
  collection_ledger_ids: number[];
  shifts: ShiftValues[];
  cashiers: CashierValues[];
  fuel_pumps: FuelPumpValues[];
};

/** The three tabs, in web's order. Each edits one list of the form. */
export const STATION_TABS = [
  { key: 'shifts', field: 'shifts' },
  { key: 'cashiers', field: 'cashiers' },
  { key: 'fuelPumps', field: 'fuel_pumps' },
] as const;

export const LAST_TAB = STATION_TABS.length - 1;

// ---------- Validation (web getValidationSchema) ----------

export const stationSchema = yup.object({
  name: yup.string().required(v.stationNameRequired).typeError(v.stationNameRequired),
  collection_ledger_ids: yup
    .array()
    .of(yup.number().required())
    .min(1, v.atLeastOneCollectionAccount)
    .required(v.collectionAccountsRequired),
  shifts: yup
    .array()
    .of(
      yup.object({
        name: yup.string().required(v.shiftNameRequired).typeError(v.shiftNameRequired),
        start_time: yup.string().required(v.startTimeRequired),
        end_time: yup.string().required(v.endTimeRequired),
      })
    )
    .min(1, v.atLeastOneShift),
  cashiers: yup
    .array()
    .of(
      yup.object({
        name: yup.string().required(v.cashierNameRequired).typeError(v.cashierNameRequired),
        ledger_ids: yup
          .array()
          .min(1, v.atLeastOneLedger)
          .required(v.ledgerNameRequired)
          .typeError(v.ledgerNameRequired),
      })
    )
    .min(1, v.atLeastOneCashier),
  fuel_pumps: yup
    .array()
    .of(
      yup.object({
        name: yup.string().required(v.pumpNameRequired).typeError(v.pumpNameRequired),
        // '' fails as "not a number", so the type error carries the required message (web).
        product_id: yup.number().required(v.fuelNameRequired).typeError(v.fuelNameRequired),
        tank_id: yup.number().required(v.tankNameRequired).typeError(v.tankNameRequired),
      })
    )
    .min(1, v.atLeastOneFuelPump),
});

// ---------- Starting values ----------

// Web getCurrentTime and getDefaultEndTime: a new shift runs from now for eight hours.
const currentTime = () => dayjs().format('HH:mm');
const defaultEndTime = () => dayjs().add(8, 'hour').format('HH:mm');

export const newShift = (): ShiftValues => ({
  name: '',
  start_time: currentTime(),
  end_time: defaultEndTime(),
  description: '',
});

export const newCashier = (): CashierValues => ({ name: '', ledger_ids: [], description: '' });

export const newFuelPump = (): FuelPumpValues => ({ name: '', product_id: '', tank_id: '' });

/** Web's defaultValues: the station's own lists, or one empty row in each. */
export function stationFormDefaults(station?: FuelStation | null): StationFormValues {
  return {
    name: station?.name || '',
    address: station?.address || '',
    users: (station?.users ?? []).map((user) => ({ id: user.id, name: user.name })),
    collection_ledger_ids: station?.collection_ledgers?.map((ledger) => ledger.id) || [],
    shifts: station?.shifts?.length
      ? station.shifts.map((shift) => ({
          id: shift.id,
          name: shift.name,
          start_time: shift.start_time || currentTime(),
          end_time: shift.end_time || defaultEndTime(),
          description: shift.description || '',
        }))
      : [newShift()],
    cashiers: station?.cashiers?.length
      ? station.cashiers.map((cashier) => ({
          id: cashier.id,
          name: cashier.name,
          ledger_ids: cashier.ledgers?.map((ledger) => ledger.id) || [],
          description: cashier.description || '',
        }))
      : [newCashier()],
    fuel_pumps: station?.fuel_pumps?.length
      ? station.fuel_pumps.map((pump) => ({
          id: pump.id,
          name: pump.name,
          product_id: pump.product_id,
          tank_id: pump.tank_id,
        }))
      : [newFuelPump()],
  };
}

// ---------- Body ----------

/**
 * Web sends the form values as they are, with the station's `id` when editing. Its pumps also
 * carry the picked tank object (`tank`), which feeds web's tank picker; the tank itself is
 * `tank_id`, which web's schema requires. Deviation: mobile sends `tank_id` alone (not yet
 * checked against the backend: if a saved pump loses its tank, send `tank: { id, name }` too).
 */
export function stationPayload(values: StationFormValues, id?: number): FuelStationPayload {
  return {
    ...(id ? { id } : {}),
    name: values.name,
    address: values.address,
    user_ids: values.users.map((user) => user.id),
    collection_ledger_ids: values.collection_ledger_ids,
    shifts: values.shifts.map((shift) => ({
      id: shift.id,
      name: shift.name,
      start_time: shift.start_time,
      end_time: shift.end_time,
      description: shift.description,
    })),
    cashiers: values.cashiers.map((cashier) => ({
      id: cashier.id,
      name: cashier.name,
      ledger_ids: cashier.ledger_ids,
      description: cashier.description,
    })),
    fuel_pumps: values.fuel_pumps.map((pump) => ({
      id: pump.id,
      name: pump.name,
      product_id: pump.product_id,
      tank_id: pump.tank_id,
    })),
  };
}

// ---------- Errors ----------

/**
 * A server validation key as a form path: `user_ids` is the users picker, and the errors of one
 * id inside a list of ids (`collection_ledger_ids.0`, `cashiers.1.ledger_ids.0`) go to the picker.
 */
export const formErrorPath = (field: string) =>
  field
    .replace(/^user_ids(\.\d+)?$/, 'users')
    .replace(/^collection_ledger_ids\.\d+$/, 'collection_ledger_ids')
    .replace(/^(cashiers\.\d+\.ledger_ids)\.\d+$/, '$1');

/**
 * The tab to show after a save fails on these fields: the open one when it has an error,
 * otherwise the first tab that does (the station fields above the tabs are always in view).
 */
export function tabToShow(activeTab: number, failedFields: string[]) {
  const tabs = failedFields
    .map((field) => STATION_TABS.findIndex((tab) => tab.field === field.split('.')[0]))
    .filter((tab) => tab >= 0);
  return tabs.length === 0 || tabs.includes(activeTab) ? activeTab : Math.min(...tabs);
}
