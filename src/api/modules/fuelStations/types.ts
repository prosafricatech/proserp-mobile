// Port of the live-repo Fuel Stations types: fuelStation/Stations/StationType.tsx,
// shifts/SalesShiftTypes.tsx and dippings/DippingsTypes.tsx. Web's declarations are loose (many
// `any`), so the shapes below follow what the web components read: StationForm, SaleShiftForm
// and its tabs, the shift and dipping documents and the five reports (which declare their own
// row types), plus the request bodies the forms send. Field names are the backend's.

// ---------- Shared ----------

/** What every fuel list answers (Laravel paginator; web JumboRqList reads `data` and `total`). */
export type FuelPage<T> = {
  data: T[];
  total?: number;
  current_page?: number;
  last_page?: number;
  per_page?: number;
  from?: number | null;
  to?: number | null;
  next_page_url?: string | null;
};

/** Web JumboRqList params: page (default 1), limit (default 10) and the search keyword. */
export type FuelListParams = {
  page?: number;
  limit?: number;
  keyword?: string;
};

/** What a save or delete answers (web shows `message` in its snackbar). */
export type FuelMessage = { message: string };

/** A ledger as a station or shift carries it. Cash ledgers have `ledger_group_id` 13. */
export type FuelLedger = {
  id: number;
  name: string;
  ledger_group_id?: number;
};

/** A product as a station, shift or report names it. */
export type FuelProduct = {
  id: number;
  name: string;
};

export type FuelUser = {
  id: number;
  name: string;
};

// ---------- Stations (web Stations/StationType.tsx, StationForm, the shift form's reads) ----

/** A shift team of a station (web station.shifts; the shift form's "shift team"). */
export type FuelShiftTeam = {
  id: number;
  name: string;
  /** HH:mm(:ss). The shift form combines it with the chosen date. */
  start_time?: string | null;
  end_time?: string | null;
  description?: string | null;
};

/** A cashier of a station, with the ledgers they account to (cash ones have group 13). */
export type FuelCashier = {
  id: number;
  name: string;
  description?: string | null;
  ledgers: FuelLedger[];
  ledger_ids?: number[];
};

export type FuelPump = {
  id: number;
  name: string;
  product_id: number;
  tank_id: number;
  product?: FuelProduct | null;
  tank?: FuelTank | null;
};

/** A tank is a (sub-)store of the station (web Store). */
export type FuelTank = {
  id: number;
  name: string;
  alias?: string | null;
  description?: string | null;
};

/**
 * A station as the stations list and GET /fuel-stations/user-stations/{userId}/ answer it: the
 * shift teams, cashiers (with ledgers), pumps (with their product and tank), tanks, products,
 * collection ledgers (with `ledger_group_id`) and users. The shift form, the shift document and
 * the reports read all of these from the chosen station.
 */
export type FuelStation = {
  id: number;
  name: string;
  address?: string | null;
  shifts?: FuelShiftTeam[];
  cashiers?: FuelCashier[];
  fuel_pumps?: FuelPump[];
  tanks?: FuelTank[];
  products?: FuelProduct[];
  collection_ledgers?: FuelLedger[];
  users?: FuelUser[];
};

/** Web StationForm's body (POST /fuel-stations/stations, PUT /fuel-stations/stations/{id}). */
export type FuelStationPayload = {
  id?: number;
  name: string;
  address: string;
  user_ids: number[];
  collection_ledger_ids: number[];
  shifts: {
    id?: number;
    name: string;
    start_time?: string;
    end_time?: string;
    description?: string;
  }[];
  cashiers: {
    id?: number;
    name: string;
    ledger_ids: number[];
    description?: string;
  }[];
  fuel_pumps: {
    id?: number;
    name: string;
    product_id: number | '';
    tank_id: number | '';
  }[];
};

// ---------- Sales shifts (web shifts/SalesShiftTypes.tsx, SaleShiftForm, shifts/preview) ----

/** Web StationShiftsStatusSelector's values. */
export type SalesShiftStatusFilter = 'All' | 'Pending' | 'Closed';

/**
 * Web getStationShifts params: the list's filters, or the form's duplicate heads-up
 * (`{ stationId, sales_outlet_shift_id, status: 'All', from, to, limit: 1 }`). Web sends
 * `sales_outlet_shift_id: 'null'` for every team, and `from` / `to` only while the date filter is
 * applied.
 */
export type StationShiftsParams = FuelListParams & {
  stationId: number;
  sales_outlet_shift_id?: number | 'null';
  status?: SalesShiftStatusFilter;
  from?: string | null;
  to?: string | null;
};

/** A row of the shifts list. `status` is 'closed' once the shift is closed. */
export type SalesShift = {
  id: number;
  shiftNo: string;
  sales_outlet_shift_id: number;
  shift_start: string;
  shift_end: string;
  status: string;
};

export type ShiftPumpReading = {
  id?: number;
  fuel_pump_id: number;
  product_id: number;
  tank_id: number;
  opening: number;
  closing: number;
  /** The server adds the product (the shift document prices a detailed row by it). */
  product?: FuelProduct | null;
};

export type ShiftFuelVoucher = {
  id?: number;
  stakeholder_id?: number | null;
  stakeholder?: { id: number; name: string } | null;
  expense_ledger_id?: number | null;
  expense_ledger?: FuelLedger | null;
  product_id: number;
  quantity: number;
  amount?: number;
  reference?: string | null;
  narration?: string | null;
  /** Set once the voucher is on a fuel voucher invoice (it can no longer change). */
  fuel_voucher_invoice_id?: number | null;
  invoice_no?: string | null;
  /** The shift document and Excel show it, or "FV-{n}" without one. */
  voucherNo?: string | null;
};

export type ShiftTankAdjustment = {
  id?: number;
  tank_id: number;
  product_id: number;
  quantity: number;
  operator: '+' | '-';
  description: string;
};

/** A cashier's other transaction as the server answers it (the form sends `ledger_id`). */
export type ShiftOtherTransaction = {
  id?: number;
  debit_ledger?: FuelLedger | null;
  amount: number;
  narration?: string | null;
};

export type ShiftCashier = {
  id: number;
  name: string;
  pump_readings?: ShiftPumpReading[];
  fuel_vouchers?: ShiftFuelVoucher[];
  tank_adjustments?: ShiftTankAdjustment[];
  other_transactions?: ShiftOtherTransaction[];
  main_ledger?: { id: number; name: string; amount: number } | null;
  collected_amount?: number | null;
  collection_ledger_id?: number | null;
  /** Read by the shift Excel (web salesShifts exporter), when the server sends them. */
  ledgers?: FuelLedger[];
  narration?: string | null;
};

export type ShiftDippingReading = {
  id?: number;
  tank_id: number;
  product_id: number;
  reading: number;
};

export type ShiftDipping = {
  id?: number;
  readings: ShiftDippingReading[];
};

/** A payment received during the shift (debit = paid to, credit = paid by). */
export type ShiftPaymentReceived = {
  id?: number;
  debit_ledger_id: number;
  credit_ledger_id: number;
  amount: number;
  narration: string;
  /** When the server adds them (web's shift summary reads `debit_ledger.ledger_group_id`). */
  debit_ledger?: FuelLedger | null;
  credit_ledger?: FuelLedger | null;
};

/** A tank's stock movement over the shift (the document's dipping table). */
export type ShiftTank = {
  id: number;
  name?: string | null;
  opening_reading?: number;
  incoming?: number;
  closing_reading?: number;
  actual_sold?: number;
  tank_difference?: number;
  deviation?: number;
  /** The tank's product (the summary document prices a cashier's tank adjustments by it). */
  product?: FuelProduct | null;
};

/**
 * GET /fuel-stations/sales-shifts/{id}: the shift with everything its form and document read.
 * Web EditShift and the View dialog both load it as ['showshiftDetails', { id }].
 */
export type SalesShiftDetail = SalesShift & {
  shift?: FuelShiftTeam | null;
  fuel_prices?: { product_id: number; price: number }[];
  cashiers?: ShiftCashier[];
  pump_readings?: ShiftPumpReading[];
  adjustments?: ShiftTankAdjustment[];
  fuel_vouchers?: ShiftFuelVoucher[];
  shift_tanks?: ShiftTank[];
  opening_dipping?: ShiftDipping | null;
  closing_dipping?: ShiftDipping | null;
  payments_received?: ShiftPaymentReceived[];
  /** Who recorded the shift and who changed it last (the document's Recorded By / Updated By). */
  creator?: FuelUser | null;
  updator?: FuelUser | null;
};

/** Web SaleShiftForm's body (POST /fuel-stations/sales-shifts, PUT …/sales-shifts/{id}). */
export type SalesShiftPayload = {
  id?: number;
  submit_type: 'suspend' | 'close';
  sales_outlet_shift_id: number;
  shift_start: string;
  shift_end: string;
  product_prices: { product_id: number; price: number }[];
  cashiers: {
    id: number;
    name: string;
    selected_pumps: number[];
    pump_readings: ShiftPumpReading[];
    fuel_vouchers: {
      id?: number;
      stakeholder_id: number | null;
      expense_ledger_id: number | null;
      product_id: number;
      quantity: number;
      amount?: number;
      reference?: string | null;
      narration?: string | null;
    }[];
    // The autosave sends the form as it stands (web skips validation then), so a new row can
    // still hold '' or null.
    tank_adjustments: (Omit<ShiftTankAdjustment, 'tank_id' | 'description'> & {
      tank_id: number | null;
      description: string | null;
    })[];
    other_transactions: {
      ledger_id: number | '' | null;
      amount: number | '';
      narration?: string | null;
    }[];
    main_ledger: { id: number; name: string; amount: number } | null;
    /** Web also sends the reconciliation's main ledger id and amount while one is chosen. */
    main_ledger_id?: number | null;
    main_ledger_amount?: number;
    collected_amount: number | string | null;
    collection_ledger_id: number | null;
  }[];
  dipping_before: ShiftDippingReading[];
  dipping_after: ShiftDippingReading[];
  payments_received: ShiftPaymentReceived[];
};

/**
 * What a shift save answers. Web keeps `id` from the first POST and copies the server ids of
 * fuel vouchers and payments received back into the form from `salesShift` (or the top level).
 */
export type SalesShiftSaveResponse = {
  message?: string;
  id?: number;
  salesShift?: Partial<SalesShiftDetail> | null;
  cashiers?: ShiftCashier[];
  payments_received?: ShiftPaymentReceived[];
};

/**
 * GET /fuel-stations/{stationId}/shift-predecessor: the shift before `shift_start`. Its cashiers'
 * closing pump readings open the new shift's pumps, and its closing dipping becomes the opening
 * dipping. `null` when there is none.
 */
export type ShiftPredecessor = {
  cashiers?: { pump_readings?: { fuel_pump_id: number; closing: number }[] }[];
  closing_dipping?: { readings: ShiftDippingReading[] } | null;
};

/** A product's selling price at the station at a time (GET /products-selling-prices). */
export type ProductSellingPrice = {
  product_id: number;
  price: number;
};

// ---------- Dippings (web dippings/DippingsTypes.tsx) ----------

/** A row of a station's dippings list. */
export type Dipping = {
  id: number;
  as_at: string;
  dipping_no?: string | number;
  remarks?: string | null;
  fuel_station_id?: number;
};

/** GET /fuel-stations/dippings/{id}: one dipping with a reading per tank. */
export type DippingDetail = Dipping & {
  station?: { id: number; name: string; address?: string | null } | null;
  creator?: { id: number; name: string } | null;
  readings: {
    id: number;
    tank?: FuelTank | null;
    product?: FuelProduct | null;
    reading: number;
    deviation?: number;
  }[];
};

// ---------- Reports (web fuelStation/reports and the dashboard dipping cards) ----------

/** A tank's line in the dipping report (web DippingReportPDF, dashboard LatestDippings). */
export type DippingReportTank = {
  tank: string;
  reading: number;
  opening?: number;
  stock_in?: number;
  stock_out?: number;
  calculated_stock?: number;
  deviation?: number;
  cummulative_deviation?: number;
  tank_difference?: number;
};

/** One dipping of the report: per product (`id`, `name`), its tanks. */
export type DippingReportEntry = {
  as_at: string;
  dippingNo?: string;
  from?: string;
  to?: string;
  readings: { id: number; name: string; tanks: DippingReportTank[] }[];
};

/**
 * GET /fuel-stations/dipping-report with `fuel_station_id` (the report page): one station's
 * dippings in `report_data`.
 */
export type DippingReport = {
  report_data: DippingReportEntry[];
};

/** The same report with `fuel_station_ids[]` (the dashboard cards): a list of these. */
export type DippingReportStation = DippingReport & {
  id: number;
  name: string;
};

/** A tank's movement in the tank stock report. */
export type TankStockTank = {
  tank: string;
  opening: number;
  stock_in?: number;
  stock_out?: number;
  closing: number;
};

/** A product's tanks in the tank stock report (`unit` is its symbol). */
export type TankStockProduct = {
  id: number;
  name: string;
  unit?: string | null;
  tanks: TankStockTank[];
};

/**
 * GET /fuel-stations/tank-stock-report: per day (`date`, which web prints as the block's
 * period), per product, each tank.
 */
export type TankStockReport = {
  report_data: {
    date: string;
    readings: TankStockProduct[];
  }[];
};

/** A row of GET /fuel-stations/tank-adjustments-report (web summarizeAdjustments reads these). */
export type TankAdjustmentRow = {
  id: number;
  date: string;
  station: string;
  tank: string;
  product: string;
  unit?: string | null;
  operator: '+' | '-';
  quantity: number;
  price?: number;
  value: number;
  description?: string | null;
  cashier?: string | null;
  creator?: string | null;
  shiftNo?: string | null;
  shift_id?: number | null;
  shift_status?: string | null;
};

/** Web FuelVouchersReport's query. Web leaves out the null filters (so does axios). */
export type FuelVouchersReportParams = {
  station_id?: number | null;
  from: string;
  to: string;
  stakeholder_id?: number | null;
  expense_ledger_ids?: number[] | null;
  with_receipts: 0 | 1;
};

/**
 * A row of GET /fuel-stations/fuel-vouchers-report (web types it `any`; these are what its
 * on-screen report reads). It reads `debit` and `credit` when it shows one client's receipts.
 */
export type FuelVouchersReportRow = {
  transaction_date: string;
  voucherNo?: string;
  stakeholder?: { id?: number; name: string } | null;
  expense_ledger?: { id?: number; name: string } | null;
  reference?: string | null;
  product?: { id?: number; name: string } | null;
  narration?: string | null;
  quantity: number;
  price: number;
  amount?: number;
  debit?: number;
  credit?: number;
};

// Web ShiftsSummaryReportOnScreen's row types.
export type ShiftsSummaryFuelSoldRow = {
  station_id: number;
  station_name: string;
  product_id: number;
  product_name: string;
  unit_symbol: string;
  quantity: number;
  value: number;
  avg_price: number;
};

export type ShiftsSummaryCashCreditRow = {
  station_id: number;
  station_name: string;
  shifts: number;
  total_fuel_value: number;
  credit_sales: number;
  mpesa_bank_collected: number;
  cash_expected: number;
  cash_collected: number;
  short_over: number;
  payments_received: number;
};

export type ShiftsSummaryShiftRow = {
  shift_id: number;
  shiftNo: string;
  team_name: string | null;
  station_id: number;
  station_name: string;
  shift_start: string;
  shift_end: string;
  status: string;
  cashiers: number;
  total_fuel_value: number;
  credit_sales: number;
  mpesa_bank_collected: number;
  cash_expected: number;
  cash_collected: number;
  short_over: number;
  payments_received: number;
  balance_status: 'balanced' | 'over' | 'short';
};

/** GET /fuel-stations/shifts-summary-report. */
export type ShiftsSummaryReport = {
  fuel_sold_by_product: ShiftsSummaryFuelSoldRow[];
  cash_credit_summary: ShiftsSummaryCashCreditRow[];
  shift_detail: ShiftsSummaryShiftRow[];
};

/** The shifts summary filters (no station chosen = every station of the user). */
export type ShiftsSummaryReportParams = {
  fuel_station_ids: number[];
  from: string;
  to: string;
};
