// Port of live-repo production/batches/preview/BatchOnScreen.jsx and BatchPDF.jsx: one
// production batch (outputs, by-products, inventory consumptions and other expenses) as an HTML
// page. Web shows BatchOnScreen in the View dialog and draws BatchPDF with @react-pdf/renderer
// behind its PDF tab. Mobile writes both layouts into one page for DocumentViewer: the WebView
// shows the screen layout (`@media screen`), and expo-print renders the PDF layout
// (`@media print`), so the shared PDF is web's BatchPDF. Web hardcodes the labels in English;
// they come from dictionary.manufacturing.batchDocument here.
//
// Both layouts cost the batch alike: the inventory consumptions (quantity × unit cost, or × rate
// when there is no unit cost) plus the other expenses (quantity × rate), less the by-products
// (quantity × market value). Each output takes its value percentage of that net cost.
//
// The screen layout follows the app theme like web's MUI one: paper and text colours, striped
// rows, and in dark mode the green (#29f096) headings web uses there (theme.type === 'dark'). Its
// wide tables scroll sideways on a phone. The PDF is always black on white.
//
// Deviations: on screen the total amounts use the text colour (web writes them in the
// organization's contrast colour, white by default, on the pale total row); numbers the server
// sends as text are formatted like numbers.

import type {
  BatchConsumptionItem,
  BatchInventoryConsumption,
  ProductionBatchDetail,
} from '../../../api/modules/manufacturing/types';
import type { Organization } from '../../../auth/types';
import { documentColors, esc } from '../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
  type Letterhead,
} from '../../../components/documents/letterhead';
import { dictionary, format } from '../../../i18n';
import type { Palette } from '../../../theme/palette';
import { readableDate } from '../../dashboard/format';

const t = dictionary.manufacturing.batchDocument;
const labels = t.labels;

// Web's heading colour on its dark screen.
const DARK_HEADER_COLOR = '#29f096';

// MUI shadows[2] (the tables) and shadows[1] (a consumption's items), as web's TableContainer.
const SHADOW_2 =
  '0 3px 1px -2px rgba(0, 0, 0, 0.2), 0 2px 2px 0 rgba(0, 0, 0, 0.14), 0 1px 5px 0 rgba(0, 0, 0, 0.12)';
const SHADOW_1 =
  '0 2px 1px -1px rgba(0, 0, 0, 0.2), 0 1px 1px 0 rgba(0, 0, 0, 0.14), 0 1px 3px 0 rgba(0, 0, 0, 0.12)';

export type ProductionBatchHtmlOptions = {
  organization: Organization;
  /** The app theme, for the screen layout (the PDF is always black on white). */
  palette: Palette;
  isDark: boolean;
};

export function productionBatchHtml(
  batch: ProductionBatchDetail,
  { organization, palette, isDark }: ProductionBatchHtmlOptions
) {
  const { main, light, contrast } = documentColors(organization);
  const amounts = batchAmounts(batch);
  // Web BatchPDF <PdfPage size="A4">: the PDF layout sits in the organization's letterhead.
  const letterhead = getLetterhead(organization);

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(batch.batchNo)}</title>
<style>${styles(palette)}${letterheadCss(letterhead, '30px')}</style></head>
<body>
  ${screenLayout(batch, amounts, { main, contrast, palette, isDark })}
  <div class="print">${letterheadBody(
    letterhead,
    printLayout(batch, amounts, { main, light, contrast, organization, letterhead })
  )}</div>
</body></html>`;
}

// ---------- Amounts (the same in both layouts) ----------

/** A number the server may send as text; a missing one counts as 0. */
const num = (value: unknown) => Number(value) || 0;

/** Web: a consumed item costs its unit cost, or its rate when it has none. */
const itemCost = (item: BatchConsumptionItem) => num(item.unit_cost || item.rate);

const itemsCost = (items: BatchConsumptionItem[]) =>
  items.reduce((total, item) => total + num(item.quantity) * itemCost(item), 0);

function batchAmounts(batch: ProductionBatchDetail) {
  const totalConsumptions = itemsCost(
    (batch.inventory_consumptions ?? []).flatMap((consumption) => consumption.items ?? [])
  );
  const totalOtherExpenses = (batch.ledger_expenses ?? []).reduce(
    (total, item) => total + num(item.quantity) * num(item.rate),
    0
  );
  const totalByProducts = (batch.by_products ?? []).reduce(
    (total, item) => total + num(item.quantity) * num(item.market_value),
    0
  );
  // Web combinedInputsOtherExpensesByProduct.
  const netCost = totalConsumptions + totalOtherExpenses - totalByProducts;

  // Web: an output's amount is its value percentage of the net cost.
  const outputAmount = (valuePercentage: unknown) => (num(valuePercentage) / 100) * netCost;
  const totalOutputs = (batch.outputs ?? []).reduce(
    (total, item) => total + outputAmount(item.value_percentage),
    0
  );

  return {
    totalConsumptions,
    totalOtherExpenses,
    totalByProducts,
    netCost,
    outputAmount,
    totalOutputs,
  };
}

type Amounts = ReturnType<typeof batchAmounts>;

// ---------- Formatting ----------

/** Web formatCurrency and the PDF's toLocaleString('en-US', 2 decimals). */
const money = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Web formatQuantity (the screen): up to four decimals. */
const screenQuantity = (value: unknown) =>
  num(value).toLocaleString('en-US', { maximumFractionDigits: 4 });

/** The PDF's quantity?.toLocaleString(): up to three decimals. */
const pdfQuantity = (value: unknown) => num(value).toLocaleString('en-US');

type UnitCarrier = {
  unit_symbol?: string | null;
  measurement_unit?: { symbol?: string } | null;
  product?: { unit_symbol?: string } | null;
};

/** Web getUnitSymbol: the line's unit, its measurement unit's or its product's. */
const unitSymbol = (item: UnitCarrier) =>
  item.unit_symbol || item.measurement_unit?.symbol || item.product?.unit_symbol || '';

// ---------- Styles ----------

const styles = (palette: Palette) => `
  @page { size: A4; margin: 30px; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; box-sizing: border-box; }
  body { margin: 0; }
  @media screen {
    .print { display: none; }
    body {
      padding: 16px;
      background: ${palette.paper};
      color: ${palette.textPrimary};
      font-family: -apple-system, Roboto, Helvetica, Arial, sans-serif;
    }
  }
  @media print {
    .screen { display: none; }
    body { color: #000; font-family: Helvetica, Arial, sans-serif; }
  }

  .screen .head { text-align: center; margin-bottom: 24px; }
  .screen .title { font-size: 26px; margin-bottom: 6px; }
  .screen .number { font-size: 18px; font-weight: bold; }
  .screen .facts { display: flex; flex-wrap: wrap; gap: 16px; }
  .screen .facts > div { flex: 1 1 140px; }
  .screen .summary { margin-bottom: 24px; }
  .screen .label { font-size: 14px; font-weight: 500; margin-bottom: 4px; }
  .screen .value { font-size: 16px; }
  .screen .mono { font-family: Menlo, 'Roboto Mono', monospace; }
  .screen hr { border: 0; border-top: 1px solid ${palette.divider}; margin: 24px 0; }
  .screen .section { margin-bottom: 32px; }
  .screen .section-title { font-size: 22px; text-align: center; margin-bottom: 16px; }
  .screen .table {
    border-radius: 4px;
    overflow-x: auto;
    background: ${palette.paper};
    box-shadow: ${SHADOW_2};
  }
  .screen .table.items { box-shadow: ${SHADOW_1}; }
  .screen table { width: 100%; border-collapse: collapse; }
  .screen table.wide { min-width: 640px; }
  .screen th { font-size: 14px; font-weight: 500; padding: 12px 10px; text-align: left; }
  .screen td { font-size: 14px; padding: 12px 10px; border-bottom: 1px solid ${palette.divider}; }
  .screen .num { text-align: right; white-space: nowrap; }
  .screen .center { text-align: center; }
  .screen tr.total td { background: ${palette.background}; border-bottom: none; }
  .screen .consumption { margin-bottom: 24px; }
  .screen .consumption .facts {
    padding: 16px;
    margin-bottom: 16px;
    border-radius: 4px;
    background: ${palette.background};
  }

  .print .row { display: flex; flex-direction: row; break-inside: avoid; }
  .print .logo { max-width: 100%; max-height: 70px; }
  .print .cell { min-width: 0; margin-right: 1px; overflow-wrap: anywhere; }
  .print .h { font-weight: bold; font-size: 10px; padding: 4px; }
  .print .c { font-size: 8px; padding: 2px; }
  .print .major { font-size: 12px; padding: 3px; }
  .print .mid { font-size: 10px; padding: 2px; }
  .print .min { font-size: 8px; padding: 1px; }
  .print .right { text-align: right; }
  .print .center { text-align: center; }
`;

// ---------- On screen (web BatchOnScreen) ----------

function screenLayout(
  batch: ProductionBatchDetail,
  amounts: Amounts,
  {
    main,
    contrast,
    palette,
    isDark,
  }: { main: string; contrast: string; palette: Palette; isDark: boolean }
) {
  const s = t.onScreen;
  // Web: theme.type === 'dark' ? '#29f096' : the organization's main colour.
  const headerColor = isDark ? DARK_HEADER_COLOR : main;
  // MUI action.hover, web's colour for the even rows.
  const stripe = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.04)';

  // ---- Pieces ----
  const th = (label: string, right = false) => `<th
      ${right ? 'class="num"' : ''}
      style="background:${main};color:${contrast}"
    >${esc(label)}</th>`;
  const td = (text: string, className = '') =>
    `<td${className ? ` class="${className}"` : ''}>${esc(text)}</td>`;
  const row = (index: number, cells: string[]) =>
    `<tr style="background:${index % 2 === 1 ? stripe : palette.paper}">${cells.join('')}</tr>`;
  // Web's total row: the label across the first columns, then the amount.
  const totalRow = (label: string, span: number, value: string, after: string[] = []) =>
    `<tr class="total">
      <td colspan="${span}" class="center">${esc(label)}</td>
      ${td(value, 'num mono')}${after.join('')}
    </tr>`;
  const table = (head: string[], rows: string[], className = '') => `
    <div class="table ${className}">
      <table class="${head.length >= 6 ? 'wide' : ''}">
        <thead><tr>${head.join('')}</tr></thead>
        <tbody>${rows.join('')}</tbody>
      </table>
    </div>`;
  const section = (title: string, body: string) => `
    <div class="section">
      <div class="section-title" style="color:${headerColor}">${esc(title)}</div>
      ${body}
    </div>`;
  const fact = (label: string, value: string, mono = false) => `
    <div>
      <div class="label" style="color:${headerColor}">${esc(label)}</div>
      <div class="value${mono ? ' mono' : ''}">${esc(value)}</div>
    </div>`;

  // ---- Outputs ----
  const outputs = batch.outputs ?? [];
  const outputsHtml = outputs.length
    ? section(
        s.outputs,
        table(
          [
            th(labels.serialNo),
            th(labels.product),
            th(labels.quantity, true),
            th(labels.unitCost, true),
            th(labels.amount, true),
            th(s.valuePercent, true),
            th(labels.remarks),
          ],
          [
            ...outputs.map((item, index) => {
              const amount = amounts.outputAmount(item.value_percentage);
              return row(index, [
                td(String(index + 1)),
                td(item.product?.name ?? ''),
                td(`${screenQuantity(item.quantity)} ${unitSymbol(item)}`, 'num mono'),
                td(money(amount / num(item.quantity)), 'num mono'),
                td(money(amount), 'num mono'),
                td(`${num(item.value_percentage)}%`, 'num mono'),
                td(item.description || item.remarks || ''),
              ]);
            }),
            totalRow(s.totalOutputValue, 4, money(amounts.totalOutputs), [
              td('100%', 'num'),
              td(''),
            ]),
          ]
        )
      )
    : '';

  // ---- By-products ----
  const byProducts = batch.by_products ?? [];
  const byProductsHtml = byProducts.length
    ? section(
        s.byProducts,
        table(
          [
            th(labels.rowNo),
            th(labels.product),
            th(labels.store),
            th(labels.quantity, true),
            th(labels.marketValue, true),
            th(labels.amount, true),
            th(labels.remarks),
          ],
          [
            ...byProducts.map((item, index) =>
              row(index, [
                td(String(index + 1)),
                td(item.product?.name ?? ''),
                td(item.store?.name ?? ''),
                td(`${screenQuantity(item.quantity)} ${unitSymbol(item)}`, 'num mono'),
                td(money(num(item.market_value)), 'num mono'),
                td(money(num(item.quantity) * num(item.market_value)), 'num mono'),
                td(item.description || item.remarks || ''),
              ])
            ),
            totalRow(s.totalByProductsValue, 5, money(amounts.totalByProducts), [td('')]),
          ]
        )
      )
    : '';

  // ---- Inventory consumptions: each with its date, number and store, then its items ----
  const consumption = (item: BatchInventoryConsumption) => `
    <div class="consumption">
      <div class="facts">
        ${fact(labels.date, readableDate(item.consumption_date))}
        ${fact(labels.consumptionNo, item.consumptionNo ?? '')}
        ${fact(labels.store, item.store?.name ?? '')}
      </div>
      ${table(
        [
          th(labels.rowNo),
          th(labels.product),
          th(labels.quantity, true),
          th(labels.unitCost, true),
          th(labels.amount, true),
          th(labels.description),
        ],
        (item.items ?? []).map((line, index) =>
          row(index, [
            td(String(index + 1)),
            td(line.product?.name || s.notAvailable),
            td(`${screenQuantity(line.quantity)} ${unitSymbol(line)}`, 'num mono'),
            td(money(itemCost(line)), 'num mono'),
            td(money(itemCost(line) * num(line.quantity)), 'num mono'),
            td(line.description ?? ''),
          ])
        ),
        'items'
      )}
    </div>`;
  const consumptions = batch.inventory_consumptions ?? [];
  const consumptionsHtml = consumptions.length
    ? section(s.inventoryConsumptions, consumptions.map(consumption).join(''))
    : '';

  // ---- Other expenses ----
  const expenses = batch.ledger_expenses ?? [];
  const expensesHtml = expenses.length
    ? section(
        s.otherExpenses,
        table(
          [
            th(labels.rowNo),
            th(s.expenseName),
            th(labels.quantity, true),
            th(labels.rate, true),
            th(labels.amount, true),
          ],
          [
            ...expenses.map((item, index) =>
              row(index, [
                td(String(index + 1)),
                td(item.ledger?.name ?? ''),
                td(screenQuantity(item.quantity), 'num mono'),
                td(money(num(item.rate)), 'num mono'),
                td(money(num(item.quantity) * num(item.rate)), 'num mono'),
              ])
            ),
            totalRow(s.totalOtherExpenses, 4, money(amounts.totalOtherExpenses)),
          ]
        )
      )
    : '';

  // ---- Header and summary ----
  const totalInputCost = amounts.totalConsumptions + amounts.totalOtherExpenses;

  return `<div class="screen">
    <div class="head">
      <div class="title" style="color:${headerColor}">${esc(s.title)}</div>
      <div class="number">${esc(batch.batchNo)}</div>
    </div>
    <div class="facts summary">
      ${fact(s.totalInputCost, money(totalInputCost), true)}
      ${fact(s.byProductsValue, money(amounts.totalByProducts), true)}
      ${fact(s.netProductionCost, money(amounts.netCost), true)}
      ${fact(s.totalOutputs, String(outputs.length))}
    </div>
    <hr />
    ${outputsHtml}
    ${byProductsHtml}
    ${consumptionsHtml}
    ${expensesHtml}
  </div>`;
}

// ---------- PDF (web BatchPDF) ----------
// Web lays the PDF out in flex rows (react-pdf); so does this layout, with web's flex weights.
// Cell classes: `h` web's tableHeader, `c` its tableCell (the later one wins where both apply,
// as in web's style spreads), `mid` / `min` / `major` its info sizes.

function printLayout(
  batch: ProductionBatchDetail,
  amounts: Amounts,
  {
    main,
    light,
    contrast,
    organization,
    letterhead,
  }: {
    main: string;
    light: string;
    contrast: string;
    organization: Organization;
    letterhead: Letterhead;
  }
) {
  const p = t.pdf;
  const head = `background:${main};color:${contrast}`;
  // Web's alternating rows: white, then the organization's light colour.
  const shade = (index: number) => `background:${index % 2 === 0 ? '#FFFFFF' : light}`;
  const cell = (className: string, flex: number, text: string, style = '') =>
    `<div class="cell ${className}" style="flex:${flex};${style}">${esc(text)}</div>`;
  const line = (cells: string[], style = '') =>
    `<div class="row"${style ? ` style="${style}"` : ''}>${cells.join('')}</div>`;
  // A section: its title bar across the table, the column headings, the rows and the total.
  // Sections are blocks, not flex rows, so a long one runs on to the next page as on web.
  const sectionTable = (title: string, columns: string[], rows: string[], total: string) => `
    <div style="margin-top:5px">
      ${line([cell('h c mid center', 1.5, title, head)])}
      ${line(columns)}
      ${rows.join('')}
      ${total}
    </div>`;

  // ---- Header: the logo (or the organization's name), the batch and its period ----
  // Web PdfLogo: nothing when the letterhead has a header image.
  const logo = letterhead.header
    ? ''
    : organization.logo_path
      ? `<img class="logo" src="${esc(organization.logo_path)}" />`
      : `<div class="major">${esc(organization.name)}</div>`;
  const start = readableDate(batch.start_date, true);
  const period = batch.end_date
    ? format(p.period, { start, end: readableDate(batch.end_date, true) })
    : format(p.periodInProgress, { start });

  // ---- Outputs ----
  const outputs = batch.outputs ?? [];
  const outputsHtml = outputs.length
    ? sectionTable(
        p.outputs,
        [
          cell('h c', 0.05, labels.serialNo, head),
          cell('h c', 0.4, labels.product, head),
          cell('h c', 0.25, labels.store, head),
          cell('h c', 0.2, labels.quantity, head),
          cell('h c', 0.2, labels.unitCost, head),
          cell('h c', 0.2, labels.amount, head),
          cell('h c', 0.2, p.valuePercent, head),
          cell('h c', 0.15, labels.remarks, head),
        ],
        outputs.map((item, index) => {
          const amount = amounts.outputAmount(item.value_percentage);
          const bg = shade(index);
          return line([
            cell('c', 0.05, String(index + 1), bg),
            cell('c', 0.4, item.product?.name ?? '', bg),
            cell('c', 0.25, item.store?.name ?? '', bg),
            cell(
              'c right',
              0.2,
              `${pdfQuantity(item.quantity)} ${item.measurement_unit?.symbol ?? ''}`,
              bg
            ),
            cell('c right', 0.2, money(amount / num(item.quantity)), bg),
            cell('c right', 0.2, money(amount), bg),
            cell('c right', 0.2, `${num(item.value_percentage)}%`, bg),
            cell('c', 0.15, item.remarks ?? '', bg),
          ]);
        }),
        line([
          cell('h center', 5.45, p.total, head),
          cell('h center', 4.55, money(amounts.totalOutputs), head),
        ])
      )
    : '';

  // ---- By-products ----
  const byProducts = batch.by_products ?? [];
  const byProductsHtml = byProducts.length
    ? sectionTable(
        p.byProducts,
        [
          cell('h c', 0.05, labels.serialNo, head),
          cell('h c', 0.4, labels.product, head),
          cell('h c', 0.25, labels.store, head),
          cell('h c', 0.2, labels.quantity, head),
          cell('h c', 0.2, labels.marketValue, head),
          cell('h c', 0.2, labels.amount, head),
          cell('h c', 0.15, labels.remarks, head),
        ],
        byProducts.map((item, index) => {
          const bg = shade(index);
          return line([
            cell('c', 0.05, String(index + 1), bg),
            cell('c', 0.4, item.product?.name ?? '', bg),
            cell('c', 0.25, item.store?.name ?? '', bg),
            cell(
              'c right',
              0.2,
              `${pdfQuantity(item.quantity)} ${item.measurement_unit?.symbol ?? ''}`,
              bg
            ),
            cell('c right', 0.2, money(num(item.market_value)), bg),
            cell('c right', 0.2, money(num(item.quantity) * num(item.market_value)), bg),
            cell('c', 0.15, item.remarks ?? '', bg),
          ]);
        }),
        line([
          cell('h center', 8, p.total, head),
          cell('h center', 4, money(amounts.totalByProducts), head),
        ])
      )
    : '';

  // ---- Inventory consumptions: a title bar, then per consumption its facts and items ----
  const consumptions = batch.inventory_consumptions ?? [];
  const info = (text: string) => `<div class="mid" style="flex:1">${esc(text)}</div>`;
  const consumption = (item: BatchInventoryConsumption, index: number) => {
    const items = item.items ?? [];
    return `
      ${line(
        [
          info(readableDate(item.consumption_date)),
          info(item.consumptionNo ?? ''),
          info(item.store?.name ?? ''),
        ],
        'margin-top:5px'
      )}
      <div style="${shade(index)};padding-top:4px;padding-bottom:4px">
        ${line([
          cell('h', 0.05, labels.serialNo, head),
          cell('h', 0.55, labels.product, head),
          cell('h', 0.2, labels.quantity, head),
          cell('h', 0.2, p.averageCost, head),
          cell('h', 0.2, labels.amount, head),
          cell('h', 0.2, labels.description, head),
        ])}
        ${items
          .map((entry, row) => {
            const bg = shade(row);
            return line([
              cell('c', 0.05, String(row + 1), bg),
              cell('c', 0.55, entry.product?.name ?? '', bg),
              // WEB-QUIRK: BatchPDF prints this quantity as it comes, without grouping.
              cell('c right', 0.2, `${num(entry.quantity)} ${unitSymbol(entry)}`, bg),
              cell('c right', 0.2, money(itemCost(entry)), bg),
              cell('c right', 0.2, money(itemCost(entry) * num(entry.quantity)), bg),
              cell('c', 0.2, entry.description ?? '', bg),
            ]);
          })
          .join('')}
        ${line([
          cell('h center', 0.57, p.total, head),
          cell('h center', 0.43, money(itemsCost(items)), head),
        ])}
      </div>`;
  };
  const consumptionsHtml = consumptions.length
    ? `${line([cell('h mid center', 1, p.inventoryConsumptions, head)], 'margin-top:20px')}
      ${consumptions.map(consumption).join('')}`
    : '';

  // ---- Other expenses ----
  const expenses = batch.ledger_expenses ?? [];
  const expensesHtml = expenses.length
    ? sectionTable(
        p.otherExpenses,
        [
          cell('h c', 0.05, labels.serialNo, head),
          cell('h c', 0.4, p.ledger, head),
          cell('h c', 0.2, labels.quantity, head),
          cell('h c', 0.2, labels.rate, head),
          cell('h c', 0.25, labels.amount, head),
        ],
        expenses.map((item, index) => {
          const bg = shade(index);
          return line([
            cell('c', 0.05, String(index + 1), bg),
            cell('c', 0.4, item.ledger?.name ?? '', bg),
            cell('c right', 0.2, pdfQuantity(item.quantity), bg),
            cell('c right', 0.2, money(num(item.rate)), bg),
            cell('c right', 0.25, money(num(item.quantity) * num(item.rate)), bg),
          ]);
        }),
        line([
          cell('h center', 0.785, p.total, head),
          cell('h right', 0.215, money(amounts.totalOtherExpenses), head),
        ])
      )
    : '';

  return `<div class="print">
    ${line(
      [
        `<div style="flex:1;max-width:${organization.logo_path ? 130 : 250}px">${logo}</div>`,
        `<div style="flex:1;text-align:right">
          <div class="major" style="color:${main}">${esc(p.title)}</div>
          <div class="mid">${esc(batch.batchNo)}</div>
          <div class="mid">${esc(period)}</div>
        </div>`,
      ],
      'margin-bottom:20px'
    )}
    <div style="margin-top:20px">${outputsHtml}</div>
    <div style="padding-top:10px;padding-bottom:4px">${byProductsHtml}</div>
    ${consumptionsHtml}
    <div style="margin-top:20px">${expensesHtml}</div>
    ${line(
      [
        `<div style="flex:1;padding:0.5px">
          <div class="min" style="color:${main}">${esc(p.createdBy)}</div>
          <div class="min">${esc(batch.creator?.name ?? '')}</div>
        </div>`,
        `<div style="flex:1;padding:0.5px">
          <div class="min" style="color:${main}">${esc(labels.remarks)}</div>
          <div class="min">${esc(batch.remarks ?? '')}</div>
        </div>`,
      ],
      'margin-top:50px'
    )}
  </div>`;
}
