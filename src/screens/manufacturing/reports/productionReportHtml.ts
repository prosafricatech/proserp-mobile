// The parts live-repo production/reports/ProductionOutputReportPdf.tsx and
// ProductionCostReportPdf.tsx share: an A4 landscape page in web's pdf-styles (the page shell and
// PdfLogo come from the fuel reports' port of them), the head (logo; title and period; Printed By
// and Printed On), the KPI cards, header cells in the main colour, striped rows and the page
// footer. expo-print cannot number pages from HTML, so web's footer ("title | Page x of y |
// Period") closes the document once, without the page number.

import type { Organization } from '../../../auth/types';
import { documentColors, esc } from '../../../components/documents/documentHtml';
import { dictionary } from '../../../i18n';
import { readableDate } from '../../dashboard/format';
import {
  logoHtml,
  printSize,
  reportDocument,
} from '../../fuelStations/reports/shared/fuelReportHtml';

const t = dictionary.manufacturing.reports;

/** DocumentViewer's printSize: web <Page size='A4' orientation='landscape'>. */
export const PRINT_SIZE = printSize('a4Landscape');

export type HtmlColumn = {
  label: string;
  /** Web's column width, in % of the row. */
  width: number;
  right?: boolean;
  center?: boolean;
};

/** Web's even rows are white, odd rows the organization's light colour. */
export const stripe = (organization: Organization, index: number) =>
  index % 2 === 0 ? '#FFFFFF' : documentColors(organization).light;

const align = (column: HtmlColumn) =>
  column.right ? 'text-align:right;' : column.center ? 'text-align:center;' : '';

/**
 * A header row in the main colour (web pdfStyles.tableHeader). Web aligns most headers left, even
 * over figures; `alignHeaders` follows the columns where web does.
 */
export const headerRow = (
  organization: Organization,
  columns: HtmlColumn[],
  { alignHeaders = false }: { alignHeaders?: boolean } = {}
) => {
  const { main, contrast } = documentColors(organization);
  const cells = columns
    .map(
      (column) =>
        `<th style="width:${column.width}%;background:${main};color:${contrast};${alignHeaders ? align(column) : ''}">${esc(column.label)}</th>`
    )
    .join('');
  return `<tr>${cells}</tr>`;
};

/** A body row (web pdfStyles.tableCell) on `background`; it sets the widths of a headless table. */
export const bodyRow = (
  columns: HtmlColumn[],
  values: string[],
  background: string,
  { bold = false }: { bold?: boolean } = {}
) => {
  const cells = values
    .map(
      (value, index) =>
        `<td style="width:${columns[index].width}%;${align(columns[index])}background:${background}">${esc(value)}</td>`
    )
    .join('');
  return `<tr${bold ? ' class="bold"' : ''}>${cells}</tr>`;
};

/** A table whose first row sets the column widths. */
export const htmlTable = (head: string, rows: string) =>
  `<table><thead>${head}</thead><tbody>${rows}</tbody></table>`;

/** The head of both documents: logo; title and period on the right; Printed By and On. */
export const documentHead = ({
  organization,
  title,
  period,
  userName,
}: {
  organization: Organization;
  title: string;
  period: string;
  userName?: string;
}) => {
  const { main } = documentColors(organization);
  const printed = (label: string, value: string) =>
    `<div style="flex:1;padding:2px"><div class="min" style="color:${main}">${esc(label)}</div><div class="min">${esc(value)}</div></div>`;
  return `<div class="row head">
    <div style="flex:1;max-width:120px">${logoHtml(organization, 120)}</div>
    <div style="flex:1;text-align:right">
      <div class="major" style="color:${main}">${esc(title)}</div>
      <div class="min">${esc(`${t.period}: ${period}`)}</div>
    </div>
  </div>
  <div class="row printed">
    ${printed(t.printedBy, userName ?? '')}
    ${printed(t.printedOn, readableDate(undefined, true))}
  </div>`;
};

/** The KPI cards under the head: a label in the main colour over the figure. */
export const kpiCards = (organization: Organization, cards: { label: string; value: string }[]) => {
  const { main } = documentColors(organization);
  const items = cards
    .map(
      (card) =>
        `<div class="kpi"><div class="kpi-label" style="color:${main}">${esc(card.label)}</div><div class="min">${esc(card.value)}</div></div>`
    )
    .join('');
  return `<div class="row kpis">${items}</div>`;
};

/** A centred section heading in the main colour. */
export const sectionHeading = (organization: Organization, label: string) =>
  `<div class="section" style="color:${documentColors(organization).main}">${esc(label)}</div>`;

/** The A4 landscape page with both documents' styles plus `css`, and web's footer at the end. */
export const productionReportPage = ({
  organization,
  title,
  documentTitle,
  period,
  css,
  body,
}: {
  organization: Organization;
  /** The report's name (the footer). */
  title: string;
  /** Web <Document title>: the name and the period. */
  documentTitle: string;
  period: string;
  css: string;
  body: string;
}) =>
  reportDocument({
    organization,
    title: documentTitle,
    page: 'a4Landscape',
    css: `
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  table { border-collapse: separate; border-spacing: 1px 0; }
  .head { align-items: flex-start; }
  .kpis { gap: 8px; }
  .kpi { flex: 1; border: 0.5px solid #CCCCCC; padding: 6px; }
  .kpi-label { font-size: 7px; font-weight: bold; margin-bottom: 2px; }
  .section { font-size: 9px; font-weight: bold; text-align: center; }
  .footer { display: flex; justify-content: space-between; gap: 12px; margin-top: 16px;
    padding-top: 4px; border-top: 0.5px solid #CCCCCC; font-size: 7px; }
  ${css}`,
    body: `${body}
  <div class="footer"><span>${esc(title)}</span><span>${esc(`${t.period}: ${period}`)}</span></div>`,
  });
