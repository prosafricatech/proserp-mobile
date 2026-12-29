import type {
  StockMovementResponse,
  StockMovementRow,
} from '../../../../../api/modules/procurement/stores/stock/services';
import type { Organization } from '../../../../../auth/types';
import { dictionary } from '../../../../../i18n';
import { readableDate } from '../../../../dashboard/format';
import { reportColors, reportCostCentersToShow, upTo } from '../../shared/reportHelpers';
import {
  bodyCell,
  headCell,
  infoBlock,
  reportDocument,
  reportTable,
} from '../../shared/reportHtml';

const dict = dictionary.procurement.reports.storeReports.stockMovementReport;

type Named = { name: string };

type Quantity = StockMovementRow['opening_balance'];

// Web renders the backend quantity as it came ({movement.quantity_received}).
const raw = (value: Quantity | undefined) =>
  value === null || value === undefined ? '' : String(value);

// Web parseFloat on quantities that may arrive as strings (no fallback: null gives NaN).
const float = (value: Quantity | undefined) => parseFloat(value as string);

// Quantity columns after Opening Balance, with web's PDF flex widths. `key` matches
// getEmptyMovementKeys; Produced only shows with the manufacturing module.
const MOVEMENT_COLUMNS: {
  key: string;
  label: string;
  flex: number;
  value: (movement: StockMovementRow) => Quantity | undefined;
  manufacturingOnly?: boolean;
}[] = [
  {
    key: 'purchaseReceived',
    label: dict.purchaseReceived,
    flex: 1.5,
    value: (movement) => movement.quantity_received,
  },
  {
    key: 'produced',
    label: dict.producedQuantity,
    flex: 1.5,
    value: (movement) => movement.quantity_produced,
    manufacturingOnly: true,
  },
  {
    key: 'transferIn',
    label: dict.transferIn,
    flex: 1.25,
    value: (movement) => movement.quantity_transferred_in,
  },
  {
    key: 'transferOut',
    label: dict.transferOut,
    flex: 1.25,
    value: (movement) => movement.quantity_transferred_out,
  },
  { key: 'stockGain', label: dict.stockGain, flex: 1, value: (movement) => movement.stock_gain },
  { key: 'stockLoss', label: dict.stockLoss, flex: 1, value: (movement) => movement.stock_loss },
  {
    key: 'consumed',
    label: dict.consumed,
    flex: 1.25,
    value: (movement) => movement.quantity_consumed,
  },
  { key: 'sold', label: dict.sold, flex: 1, value: (movement) => movement.quantity_sold },
];

// Closing balance rounded to 4 decimals (web Math.round(x * 10000) / 10000).
const closingBalanceOf = (movement: StockMovementRow) =>
  Math.round(
    (float(movement.opening_balance) +
      float(movement.quantity_received) +
      float(movement.quantity_produced) -
      float(movement.quantity_sold) -
      float(movement.quantity_consumed) -
      float(movement.quantity_transferred_out) +
      float(movement.quantity_transferred_in) +
      float(movement.stock_gain) -
      float(movement.stock_loss)) *
      10000
  ) / 10000;

// WEB-QUIRK: the info row's estimated closing value leaves the produced quantity out, unlike
// the table and the on-screen total.
const estimatedClosingValueOf = (movements: StockMovementRow[]) =>
  movements.reduce(
    (total, movement) =>
      total +
      movement.latest_rate *
        (float(movement.opening_balance) +
          float(movement.quantity_received) -
          float(movement.quantity_sold) -
          float(movement.quantity_consumed) -
          float(movement.quantity_transferred_out) +
          float(movement.quantity_transferred_in) +
          float(movement.stock_gain) -
          float(movement.stock_loss)),
    0
  );

// Port of the ReportDocument in live-repo reports/stockMovement/StockMovement.jsx: A3
// landscape, labels from the dictionary like web.
export function stockMovementHtml({
  movementsData,
  organization,
  accessibleCostCenters,
  userName,
  storeName,
  reportTitle,
  productCategories,
  hasManufacturing,
  financePersonnel,
  emptyKeys,
}: {
  movementsData: StockMovementResponse;
  organization: Organization;
  accessibleCostCenters?: unknown[];
  userName: string;
  storeName?: string;
  // The translated title (web passes displayReportTitle to the PDF).
  reportTitle: string;
  productCategories?: Named[];
  hasManufacturing: boolean;
  financePersonnel: boolean;
  emptyKeys: Set<string>;
}) {
  const { main } = reportColors(organization);
  const { movements, filters } = movementsData;
  const costCenters = reportCostCentersToShow(filters.cost_centers, accessibleCostCenters);
  const columns = MOVEMENT_COLUMNS.filter(
    (column) => (!column.manufacturingOnly || hasManufacturing) && !emptyKeys.has(column.key)
  );

  // ---------- info row ----------
  const info = [
    costCenters.length > 0
      ? infoBlock(
          dict.costCenters,
          costCenters.map((costCenter) => costCenter.name).join(', '),
          main,
          2
        )
      : '',
    productCategories?.length
      ? infoBlock(
          dict.categories,
          productCategories.map((category) => category.name).join(', '),
          main
        )
      : '',
    financePersonnel
      ? infoBlock(
          dict.estimatedClosingValue,
          // WEB-QUIRK: web calls toLocaleString({ maximumFractionDigits: 4 }), which passes the
          // options as the locale, so the default format (up to 3 decimals) applies.
          upTo(estimatedClosingValueOf(movements), 3),
          main,
          2
        )
      : '',
    infoBlock(dict.printedBy, userName, main),
    infoBlock(dict.printedOn, readableDate(undefined, true), main),
  ].join('');

  // ---------- table ----------
  const flexes = [
    0.5,
    4,
    0.5,
    1.25,
    ...columns.map((column) => column.flex),
    1.25,
    ...(financePersonnel ? [1.5, 1.5] : []),
  ];

  const head = (label: string) => headCell(organization, label);
  const header = [
    '<tr>',
    head(dict.sn),
    head(dict.product),
    head(dict.unit),
    head(dict.openingBalance),
    ...columns.map((column) => head(column.label)),
    head(dict.closingBalance),
    ...(financePersonnel ? [head(dict.latestRate), head(dict.estClosingValue)] : []),
    '</tr>',
  ].join('');

  const body = movements
    .map((movement, index) => {
      const cell = (value: string | number, align: 'left' | 'right' = 'left') =>
        bodyCell(organization, index, value, { align });
      const closingBalance = closingBalanceOf(movement);
      return [
        '<tr>',
        cell(index + 1),
        cell(movement.name),
        cell(movement.unit_symbol ?? ''),
        cell(raw(movement.opening_balance), 'right'),
        ...columns.map((column) => cell(raw(column.value(movement)), 'right')),
        cell(String(closingBalance), 'right'),
        // WEB-QUIRK: web misspells minimumFractionDigits, so rates and values show 0 to 2
        // decimals.
        ...(financePersonnel
          ? [
              cell(upTo(movement.latest_rate, 2), 'right'),
              cell(upTo(movement.latest_rate * closingBalance, 2), 'right'),
            ]
          : []),
        '</tr>',
      ].join('');
    })
    .join('');

  return reportDocument({
    organization,
    title: reportTitle,
    lines: [
      { text: storeName ?? '', style: 'mid' },
      {
        text: `${readableDate(filters.from, true)} - ${readableDate(filters.to, true)}`,
        style: 'min',
      },
    ],
    info,
    body: reportTable(flexes, header, body),
    size: 'A3 landscape',
  });
}
