// Port of live-repo fuelStation/shifts/preview/SalesShiftOnScreen.jsx, SalesShiftPDF.jsx,
// CashierListSummaryOnScreen.jsx and CashierListSummaryPDF.jsx: one sales shift as an HTML page,
// shown in the View dialog's WebView and turned into the PDF by expo-print (one builder for both).
//
// Web draws the screen and the PDF separately; this page carries what both show:
// - the PDF's header (logo or organization name, "Fuel Sales Shift", shift number, station) and
//   its info row (team, start, end, Recorded By, Updated By, the fuel prices);
// - Detailed off: the cashiers summary (per cashier: pump details with the tank adjustments, cash
//   distributions, cash collection), the PDF's TOTAL row (sales per product, distributions with
//   their grand total) and the screen's totals (expected, collected, short/over, cash payments,
//   GRAND TOTAL);
// - Detailed on: per cashier the pump readings, fuel vouchers, cash distribution and tank
//   adjustments, then the payments received and the cash collection summary;
// - the dipping records, unless a tank lacks an opening or closing dipping (web rule).
//
// Deviations: sections are always open (web's screen folds them), the summary stacks each
// cashier's three tables (web's PDF puts them side by side on a landscape page), so the PDF is
// portrait in both views. In the app's dark theme the page on screen turns dark, as web's screen
// does (headings in #29f096); the PDF stays light (expo-print lays pages out with print media).

import type {
  FuelPump,
  FuelShiftTeam,
  FuelTank,
  SalesShiftDetail,
  ShiftCashier,
} from '../../../api/modules/fuelStations/types';
import type { Organization } from '../../../auth/types';
import { documentColors, esc } from '../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
} from '../../../components/documents/letterhead';
import { dictionary, format } from '../../../i18n';
import { darkPalette } from '../../../theme/palette';
import { readableDate } from '../../dashboard/format';
import {
  adjustmentsByTank,
  cashierTotals,
  detailedPumpRow,
  hideDippingTable,
  priceOf,
  pumpDifference,
  pumpSalesByProduct,
  shiftTotals,
  sum,
  transactionsByLedger,
  type CountedAmount,
  type ShiftPayment,
} from './salesShiftAmounts';

const t = dictionary.fuelStations.shiftDocument;
const shiftLabels = dictionary.fuelStations.shifts.labels;

// Web's heading colour on its dark screen.
const DARK_HEADER_COLOR = '#29f096';

export type SalesShiftHtmlOptions = {
  /** Web's "Detailed" switch: the per-cashier breakdown instead of the cashiers summary. */
  detailed: boolean;
  organization: Organization;
  /** Under the shift number (web stationName); the shifts summary report has none. */
  stationName?: string | null;
  /** The station's shift teams, to name the shift's team when the shift does not carry it. */
  teams?: readonly FuelShiftTeam[];
  /** The station's pumps and tanks (web fuel_pumps / tanks); without them rows say "Pump 3". */
  pumps?: readonly FuelPump[];
  tanks?: readonly FuelTank[];
  /** Web productOptions: a product's name, or "Product {id}". */
  productName: (productId: number) => string;
  /** Every payment received (web allPaymentsReceived) and the cash ones (web paymentReceived). */
  payments?: readonly ShiftPayment[];
  cashPayments?: readonly ShiftPayment[];
  /** The app's dark theme: the page on screen turns dark, the PDF stays light. */
  isDark?: boolean;
};

type Context = Required<Omit<SalesShiftHtmlOptions, 'stationName' | 'isDark'>> & {
  pumpName: (pumpId: number) => string;
  tankName: (tankId: number) => string;
};

// ---- Formatting (web toLocaleString('en-US', 2 decimals); "+" before a positive short/over) ----

const amount = (value: number | null | undefined) =>
  (value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const signed = (value: number) => (value > 0 ? `+${amount(value)}` : amount(value));

// Web prints the litres of a cashier's grouped tank adjustments with plain toLocaleString().
const litres = (value: number) =>
  value > 0 ? `+${value.toLocaleString('en-US')}` : value.toLocaleString('en-US');

// Web colours a short/over green when positive, red otherwise.
const shortOverClass = (value: number) => (value > 0 ? 'num pos' : 'num neg');

// ---- Table pieces ----

const attributes = (className: string, colspan: number) =>
  `${className ? ` class="${className}"` : ''}${colspan > 1 ? ` colspan="${colspan}"` : ''}`;

const th = (text: string, className = '', colspan = 1) =>
  `<th${attributes(className, colspan)}>${esc(text)}</th>`;

const td = (text: string, className = '', colspan = 1) =>
  `<td${attributes(className, colspan)}>${esc(text)}</td>`;

const tr = (cells: string[], className = '') =>
  `<tr${className ? ` class="${className}"` : ''}>${cells.join('')}</tr>`;

// Web's alternating rows: white, then the organization's light colour.
const alt = (index: number) => (index % 2 === 1 ? 'alt' : '');

// Tables of six columns or more scroll sideways on a phone; on paper they fit the page.
const table = (head: string[], rows: string[]) => `
  <div class="${head.length >= 6 ? 'wide' : ''}">
    <table>
      <thead><tr>${head.join('')}</tr></thead>
      <tbody>${rows.join('')}</tbody>
    </table>
  </div>`;

const bar = (title: string) => `<div class="bar">${esc(title)}</div>`;

const caption = (title: string, className = '') =>
  `<div class="caption hc ${className}">${esc(title)}</div>`;

// ---- Header ----

function header(shift: SalesShiftDetail, options: SalesShiftHtmlOptions) {
  const { organization, stationName } = options;
  // Web PdfLogo: nothing when the letterhead has a header image.
  const logo = getLetterhead(organization).header
    ? ''
    : organization.logo_path
      ? `<img class="logo" src="${esc(organization.logo_path)}" />`
      : `<div class="major">${esc(organization.name)}</div>`;

  return `
  <div class="row head">
    <div class="logo-box">${logo}</div>
    <div class="head-text">
      <div class="major hc">${esc(t.title)}</div>
      <div class="mid">${esc(shift.shiftNo)}</div>
      ${stationName ? `<div class="mid">${esc(stationName)}</div>` : ''}
    </div>
  </div>`;
}

const info = (label: string, value: string) => `
    <div class="info-item">
      <div class="mid hc">${esc(label)}</div>
      <div class="mid">${esc(value)}</div>
    </div>`;

function infoRow(shift: SalesShiftDetail, context: Context) {
  const teamName =
    shift.shift?.name ||
    context.teams.find((team) => team.id === shift.sales_outlet_shift_id)?.name ||
    t.notAvailable;
  const updatedBy =
    shift.updator && shift.updator.name !== shift.creator?.name
      ? info(t.updatedBy, shift.updator.name)
      : '';
  const prices = (shift.fuel_prices ?? [])
    .map((fuelPrice) => info(context.productName(fuelPrice.product_id), amount(fuelPrice.price)))
    .join('');

  return `
  <div class="row info">
    ${info(shiftLabels.salesOutletShift, teamName)}
    ${info(shiftLabels.shiftStart, readableDate(shift.shift_start, true))}
    ${info(shiftLabels.shiftEnd, readableDate(shift.shift_end, true))}
    ${info(t.recordedBy, shift.creator?.name ?? '')}
    ${updatedBy}
    ${prices}
  </div>`;
}

// ---- Detailed off: the cashiers summary ----

function cashierSummary(shift: SalesShiftDetail, cashier: ShiftCashier, context: Context) {
  const totals = cashierTotals(shift, cashier);
  const readings = cashier.pump_readings ?? [];

  // Pump details: each pump's sales, then (with tank adjustments) the sub-total, the adjustments
  // by tank and their sub-total, then the TOTAL.
  const pumpRows = readings.map((reading, index) =>
    tr(
      [
        td(context.pumpName(reading.fuel_pump_id)),
        td(context.productName(reading.product_id)),
        td(amount(pumpDifference(reading) * priceOf(shift, reading.product_id)), 'num'),
      ],
      alt(index)
    )
  );
  const adjustmentRows = cashier.tank_adjustments?.length
    ? [
        tr([td(t.subTotal, '', 2), td(amount(totals.totalProductsAmount), 'num')], 'total'),
        tr([td(t.tankAdjustments, 'center', 3)], 'total'),
        ...adjustmentsByTank(shift, cashier).map((adjustment, index) =>
          tr(
            [
              td(adjustment.tankName),
              td(litres(adjustment.totalQuantity), 'num'),
              td(signed(adjustment.totalAmount), 'num'),
            ],
            alt(index)
          )
        ),
        tr(
          [td(t.adjustmentsSubTotal, '', 2), td(signed(totals.adjustmentsAmount), 'num')],
          'total'
        ),
      ]
    : [];
  const pumpTotal = totals.totalProductsAmount + totals.adjustmentsAmount;

  // Cash distributions: the main ledger (with the tank adjustments' value), the other
  // transactions by ledger and the fuel vouchers.
  const distributions: CountedAmount[] = [
    ...(cashier.main_ledger
      ? [
          {
            type: cashier.main_ledger.name,
            count: 1,
            totalAmount: (cashier.main_ledger.amount || 0) + totals.adjustmentsAmount,
          },
        ]
      : []),
    ...transactionsByLedger(cashier.other_transactions ?? []),
    {
      type: t.fuelVouchers,
      count: cashier.fuel_vouchers?.length ?? 0,
      totalAmount: totals.totalFuelVouchersAmount,
    },
  ];

  return `
  <div class="block">
    <div class="cashier hc">${esc(cashier.name)}</div>

    ${caption(t.pumpDetails)}
    ${table(
      [th(t.name), th(t.fuel), th(t.amount, 'num')],
      [
        ...pumpRows,
        ...adjustmentRows,
        tr([td(t.totalCaps, '', 2), td(amount(pumpTotal), 'num')], 'total'),
      ]
    )}

    ${caption(t.cashDistributions)}
    ${table(
      [th(t.description), th(t.count, 'num'), th(t.amount, 'num')],
      [
        ...distributions.map((line, index) =>
          tr(
            [td(line.type), td(String(line.count), 'num'), td(amount(line.totalAmount), 'num')],
            alt(index)
          )
        ),
        tr(
          [td(t.total, '', 2), td(amount(sum(distributions, (line) => line.totalAmount)), 'num')],
          'total'
        ),
      ]
    )}

    ${caption(t.cashCollection)}
    ${table(
      [th(t.expected, 'num'), th(t.collected, 'num'), th(t.overShort, 'num')],
      [
        tr([
          td(amount(totals.expectedAmount), 'num'),
          td(amount(totals.collectedAmount), 'num'),
          td(signed(totals.shortOrOver), shortOverClass(totals.shortOrOver)),
        ]),
      ]
    )}
  </div>`;
}

function cashiersSummary(shift: SalesShiftDetail, context: Context) {
  const cashiers = shift.cashiers ?? [];
  const perCashier = cashiers.map((cashier) => cashierTotals(shift, cashier));
  const totals = shiftTotals(shift, context.cashPayments, context.payments);

  // The PDF's TOTAL row: sales per product, then every distribution (the main ledgers with the
  // tank adjustments' value, the other transactions by ledger, the fuel vouchers).
  const pumpSummary = pumpSalesByProduct(shift, context.productName);
  const others = transactionsByLedger(
    cashiers.flatMap((cashier) => cashier.other_transactions ?? [])
  );
  const totalVouchersAmount = sum(
    perCashier,
    (cashierTotal) => cashierTotal.totalFuelVouchersAmount
  );
  const totalMainLedger =
    sum(cashiers, (cashier) => cashier.main_ledger?.amount || 0) +
    sum(perCashier, (cashierTotal) => cashierTotal.adjustmentsAmount);
  const distributions: CountedAmount[] = [
    { type: t.mainLedger, count: cashiers.length, totalAmount: totalMainLedger },
    ...others,
    {
      type: t.fuelVouchers,
      count: sum(cashiers, (cashier) => cashier.fuel_vouchers?.length ?? 0),
      totalAmount: totalVouchersAmount,
    },
  ];
  const grandTotal =
    totalVouchersAmount + sum(others, (line) => line.totalAmount) + totalMainLedger;

  // The screen's totals: the GRAND TOTAL is what was collected plus the cash payments received.
  const cashPaymentsRow = context.cashPayments.length
    ? tr([
        td(t.totalCashPaymentsReceived, 'strong'),
        td(amount(totals.paymentsReceivedTotal), 'num strong'),
      ])
    : '';

  return `
  ${bar(t.cashiersSummary)}
  ${cashiers.map((cashier) => cashierSummary(shift, cashier, context)).join('')}

  <div class="block">
    ${bar(t.totalCaps)}

    ${caption(t.pumpDetails)}
    ${table(
      [th(t.fuel), th(t.amount, 'num')],
      [
        ...pumpSummary.map((line, index) =>
          tr([td(line.type), td(amount(line.totalAmount), 'num')], alt(index))
        ),
        tr(
          [td(t.totalCaps), td(amount(sum(pumpSummary, (line) => line.totalAmount)), 'num')],
          'total'
        ),
      ]
    )}

    ${caption(t.cashDistributions)}
    ${table(
      [th(t.description), th(t.count, 'num'), th(t.amount, 'num')],
      [
        ...distributions.map((line, index) =>
          tr(
            [td(line.type), td(String(line.count), 'num'), td(amount(line.totalAmount), 'num')],
            alt(index)
          )
        ),
        tr([td(t.grandTotal, '', 2), td(amount(grandTotal), 'num')], 'total'),
      ]
    )}

    ${caption(t.cashCollection)}
    <table class="totals">
      <tbody>
        ${tr([
          td(t.totalExpectedAmount, 'strong'),
          td(amount(totals.totalExpectedAmount), 'num strong'),
        ])}
        ${tr([td(t.totalCollectedAmount), td(amount(totals.totalCollectedAmount), 'num')])}
        ${tr([
          td(t.shortOver),
          td(signed(totals.totalShortOrOver), `${shortOverClass(totals.totalShortOrOver)} strong`),
        ])}
        ${cashPaymentsRow}
        ${tr(
          [
            td(t.grandTotalCaps, 'grand'),
            td(amount(totals.totalCollectedAmount + totals.paymentsReceivedTotal), 'num grand'),
          ],
          'total'
        )}
      </tbody>
    </table>
  </div>`;
}

// ---- Detailed on: each cashier's breakdown ----

function cashierDetails(shift: SalesShiftDetail, cashier: ShiftCashier, context: Context) {
  const totals = cashierTotals(shift, cashier);
  const readings = cashier.pump_readings ?? [];
  const vouchers = cashier.fuel_vouchers ?? [];
  const transactions = cashier.other_transactions ?? [];
  const adjustments = cashier.tank_adjustments ?? [];
  const parts: string[] = [];

  if (readings.length) {
    parts.push(`
    ${bar(format(t.pumpReadingsOf, { name: cashier.name }))}
    ${table(
      [
        th(t.pump),
        th(t.product),
        th(t.opening, 'num'),
        th(t.closing, 'num'),
        th(t.difference, 'num'),
        th(t.price, 'num'),
        th(t.amount, 'num'),
      ],
      [
        ...readings.map((reading, index) => {
          const row = detailedPumpRow(shift, cashier, reading);
          return tr(
            [
              td(context.pumpName(reading.fuel_pump_id)),
              td(context.productName(reading.product_id)),
              td(amount(reading.opening), 'num'),
              td(amount(reading.closing), 'num'),
              td(amount(row.difference), 'num'),
              td(amount(row.price), 'num'),
              td(amount(row.totalAmount), 'num strong'),
            ],
            alt(index)
          );
        }),
        // WEB-QUIRK: each row adds the cashier's tank adjustments of its product, but the Total
        // Amount is the pump sales without them, as web's PDF and Excel print it (web's screen
        // adds the rows up instead).
        tr([td(t.totalAmount, '', 6), td(amount(totals.totalProductsAmount), 'num')], 'total'),
      ]
    )}`);
  }

  if (vouchers.length) {
    parts.push(`
    ${caption(format(t.fuelVouchersOf, { name: cashier.name }), 'center')}
    ${table(
      [
        th(t.voucherNo),
        th(t.client),
        th(t.narration),
        th(t.product),
        th(t.quantity, 'num'),
        th(t.amount, 'num'),
      ],
      [
        ...vouchers.map((voucher, index) =>
          tr(
            [
              td(voucher.voucherNo || `FV-${index + 1}`),
              td(voucher.stakeholder?.name || t.internalExpense),
              td(voucher.narration || '-'),
              td(context.productName(voucher.product_id)),
              td(amount(voucher.quantity), 'num'),
              td(amount(voucher.quantity * priceOf(shift, voucher.product_id)), 'num'),
            ],
            alt(index)
          )
        ),
        tr(
          [td(t.totalFuelVouchers, '', 5), td(amount(totals.totalFuelVouchersAmount), 'num')],
          'total'
        ),
      ]
    )}`);
  }

  if (cashier.main_ledger || transactions.length) {
    const mainLedger = cashier.main_ledger;
    parts.push(`
    ${caption(format(t.cashDistributionOf, { name: cashier.name }), 'center')}
    ${table(
      [th(t.account), th(t.narration), th(t.amount, 'num')],
      [
        mainLedger
          ? tr([
              td(mainLedger.name || format(t.ledgerFallback, { id: mainLedger.id })),
              td(''),
              td(amount(mainLedger.amount), 'num'),
            ])
          : '',
        ...transactions.map((transaction, index) =>
          tr(
            [
              td(transaction.debit_ledger?.name || '-'),
              td(transaction.narration || '-'),
              td(amount(transaction.amount), 'num'),
            ],
            alt(index + 1)
          )
        ),
        tr(
          [
            td(t.totalDistributed, '', 2),
            td(amount(totals.otherTransactionsTotal + (mainLedger?.amount || 0)), 'num'),
          ],
          'total'
        ),
        tr([td(t.cashCollected, '', 2), td(amount(totals.collectedAmount), 'num')], 'soft'),
        tr(
          [
            td(t.shortOver, '', 2),
            td(signed(totals.shortOrOver), shortOverClass(totals.shortOrOver)),
          ],
          'soft'
        ),
      ]
    )}`);
  }

  if (adjustments.length) {
    parts.push(`
    ${caption(format(t.tankAdjustmentsOf, { name: cashier.name }), 'center')}
    ${table(
      [th(t.product), th(t.tank), th(t.description), th(t.operator), th(t.quantity, 'num')],
      adjustments.map((adjustment, index) =>
        tr(
          [
            td(context.productName(adjustment.product_id)),
            td(context.tankName(adjustment.tank_id)),
            td(adjustment.description || '-'),
            td(adjustment.operator),
            td(amount(adjustment.quantity), 'num'),
          ],
          alt(index)
        )
      )
    )}`);
  }

  return `<div class="block">${parts.join('')}</div>`;
}

function paymentsReceived(context: Context) {
  const payments = context.payments;
  return `
  <div class="block">
    ${bar(t.paymentsReceived)}
    ${table(
      [th(t.payFrom), th(t.payTo), th(t.narration), th(t.amount, 'num')],
      [
        ...payments.map((payment, index) =>
          tr(
            [
              td(payment.creditLedger?.name || '-'),
              td(payment.debitLedger?.name || '-'),
              td(payment.narration || '-'),
              td(amount(payment.amount), 'num'),
            ],
            alt(index)
          )
        ),
        tr(
          [
            td(t.totalPayments, '', 3),
            td(amount(sum(payments, (payment) => payment.amount || 0)), 'num'),
          ],
          'total'
        ),
      ]
    )}
  </div>`;
}

function cashCollectionSummary(shift: SalesShiftDetail, context: Context) {
  const totals = shiftTotals(shift, context.cashPayments, context.payments);
  const cashPaymentRows = context.cashPayments.length
    ? [
        tr([td(t.totalCashPayments), td(amount(totals.paymentsReceivedTotal), 'num')], 'soft'),
        tr(
          [
            td(t.grandTotalWithPayments),
            td(amount(totals.totalCollectedAmount + totals.paymentsReceivedTotal), 'num'),
          ],
          'total'
        ),
      ]
    : [];

  return `
  <div class="block">
    ${bar(t.cashCollectionSummary)}
    <table class="totals">
      <tbody>
        ${tr([td(t.totalExpected, 'strong'), td(amount(totals.totalExpectedAmount), 'num')])}
        ${tr(
          [td(t.totalCollected, 'strong'), td(amount(totals.totalCollectedAmount), 'num')],
          'soft'
        )}
        ${tr([
          td(t.shortOver, 'strong'),
          td(signed(totals.totalShortOrOver), `${shortOverClass(totals.totalShortOrOver)} strong`),
        ])}
        ${cashPaymentRows.join('')}
      </tbody>
    </table>
  </div>`;
}

// ---- Both views: the dipping records ----

function dippingRecords(shift: SalesShiftDetail, context: Context) {
  const tanks = shift.shift_tanks ?? [];
  return `
  <div class="block">
    ${bar(t.dippingRecords)}
    ${table(
      [
        th(t.tank),
        th(t.opening, 'num'),
        th(t.purchase, 'num'),
        th(t.total, 'num'),
        th(t.closing, 'num'),
        th(t.tankDifference, 'num'),
        th(t.actualSold, 'num'),
        th(t.posNeg, 'num'),
      ],
      tanks.map((tank, index) =>
        tr(
          [
            td(tank.name || context.tankName(tank.id)),
            td(amount(tank.opening_reading), 'num'),
            td(amount(tank.incoming), 'num'),
            td(amount((tank.opening_reading || 0) + (tank.incoming || 0)), 'num'),
            td(amount(tank.closing_reading), 'num'),
            td(amount(tank.tank_difference), 'num'),
            td(amount(tank.actual_sold), 'num'),
            td(amount(tank.deviation), 'num'),
          ],
          alt(index)
        )
      )
    )}
  </div>`;
}

// ---- Page ----

function styles(organization: Organization, isDark: boolean) {
  const { main, light, contrast } = documentColors(organization);
  // Web's screen in dark mode: dark page, light text, green headings. Only the screen: the PDF
  // is printed with print media and stays light.
  const dark = isDark
    ? `
    @media screen {
      body { background: ${darkPalette.background}; color: ${darkPalette.textPrimary}; }
      .hc { color: ${DARK_HEADER_COLOR}; }
      tr.alt td, tr.soft td { background: rgba(255, 255, 255, 0.06); }
    }`
    : '';

  return `
    @page { size: A4; margin: 24px; }
    body {
      font-family: Helvetica, Arial, sans-serif;
      color: #000;
      margin: 0;
      padding: 12px;
    }
    .row { display: flex; flex-direction: row; }
    .head { justify-content: space-between; align-items: flex-start; margin-bottom: 20px; }
    .logo-box { max-width: 130px; }
    .logo { max-width: 130px; max-height: 70px; }
    .head-text { text-align: right; }
    .major { font-size: 14px; font-weight: bold; padding: 3px; }
    .mid { font-size: 10px; padding: 2px; }
    .info { flex-wrap: wrap; margin-bottom: 6px; }
    .info-item { flex: 1 1 22%; min-width: 100px; padding: 2px; }
    .hc { color: ${main}; }
    .bar {
      background: ${main};
      color: ${contrast};
      font-size: 13px;
      font-weight: bold;
      text-align: center;
      padding: 8px;
      border-radius: 4px;
      margin: 18px 0 8px;
    }
    .cashier { font-size: 13px; font-weight: bold; margin: 16px 0 4px; }
    .caption { font-size: 11px; font-weight: bold; margin: 10px 0 4px; }
    .center { text-align: center; }
    .block { page-break-inside: avoid; }
    table { width: 100%; border-collapse: collapse; }
    thead { display: table-header-group; }
    tr { page-break-inside: avoid; }
    th {
      background: ${main};
      color: ${contrast};
      font-size: 9.5px;
      font-weight: bold;
      padding: 4px;
      text-align: left;
    }
    td { font-size: 9px; padding: 3px 4px; vertical-align: top; }
    .num { text-align: right; }
    .strong { font-weight: bold; }
    tr.alt td { background: ${light}; }
    tr.soft td { background: ${light}; font-weight: bold; }
    tr.total td { background: ${main}; color: ${contrast}; font-weight: bold; }
    .pos { color: #4a990e; font-weight: bold; }
    .neg { color: red; font-weight: bold; }
    .totals td { font-size: 10px; padding: 5px 4px; }
    .totals td.grand { font-size: 12px; padding: 8px 4px; }
    .footer { text-align: center; font-size: 9px; margin-top: 16px; }
    @media screen {
      .wide { overflow-x: auto; }
      .wide table { min-width: 560px; }
    }
    ${dark}`;
}

/** The shift's document: the same page on screen and in the PDF. */
export function salesShiftHtml(shift: SalesShiftDetail, options: SalesShiftHtmlOptions) {
  const pumps = options.pumps ?? [];
  const tanks = options.tanks ?? [];
  const context: Context = {
    detailed: options.detailed,
    organization: options.organization,
    teams: options.teams ?? [],
    pumps,
    tanks,
    productName: options.productName,
    payments: options.payments ?? [],
    cashPayments: options.cashPayments ?? [],
    pumpName: (pumpId) =>
      pumps.find((pump) => pump.id === pumpId)?.name || format(t.pumpFallback, { id: pumpId }),
    tankName: (tankId) =>
      tanks.find((tank) => tank.id === tankId)?.name || format(t.tankFallback, { id: tankId }),
  };

  const body = options.detailed
    ? `
    ${(shift.cashiers ?? []).map((cashier) => cashierDetails(shift, cashier, context)).join('')}
    ${context.payments.length ? paymentsReceived(context) : ''}
    ${shift.cashiers?.length ? cashCollectionSummary(shift, context) : ''}`
    : cashiersSummary(shift, context);

  const dipping =
    !hideDippingTable(shift) && shift.shift_tanks?.length ? dippingRecords(shift, context) : '';

  // Web <PdfPage>: the organization's letterhead (A4 portrait, the page mobile prints).
  const letterhead = getLetterhead(options.organization);

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    ${styles(options.organization, !!options.isDark)}
    ${letterheadCss(letterhead, '24px')}
  </style>
</head>
<body>${letterheadBody(
    letterhead,
    `
  ${header(shift, options)}
  ${infoRow(shift, context)}
  ${body}
  ${dipping}
  ${letterhead.footer ? '' : '<div class="footer">Powered by: proserp.co.tz</div>'}
`
  )}</body>
</html>`;
}
