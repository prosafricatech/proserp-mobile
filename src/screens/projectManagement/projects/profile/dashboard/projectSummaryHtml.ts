// Port of live-repo projectManagement/projects/profile/dashboard/ProjectLiabilitiesPDF.jsx and
// ProjectInventoryValuePDF.jsx (@react-pdf/renderer) as A4 HTML for the document viewer and
// expo-print: the project's creditors / debtors summary or its inventory value per category.
import dayjs from 'dayjs';
import type { Project } from '../../../../../api/modules/projectManagement/types';
import type { Organization } from '../../../../../auth/types';
import { esc } from '../../../../../components/documents/documentHtml';
import {
  getLetterhead,
  letterheadBody,
  letterheadCss,
} from '../../../../../components/documents/letterhead';
import { dictionary } from '../../../../../i18n';
import { formatAmount, type LiabilityKind, type SummaryRow } from './dashboardData';

const t = dictionary.projectManagement.dashboard;

// These two PDFs fall back with ?? and use a lighter row colour than the other documents.
const colors = (organization: Organization) => ({
  main: organization.settings?.main_color ?? '#2113AD',
  light: organization.settings?.light_color ?? '#F4F6FB',
  contrast: organization.settings?.contrast_text ?? '#FFFFFF',
});

type SummaryDocument = {
  organization: Organization;
  project: Project;
  currencyCode?: string;
  rows: SummaryRow[];
  total: number;
};

function summaryHtml({
  organization,
  project,
  currencyCode,
  rows,
  total,
  documentTitle,
  heading,
  firstColumn,
  emptyMessage,
  tree,
}: SummaryDocument & {
  documentTitle: string;
  heading: string;
  firstColumn: string;
  emptyMessage: string;
  // Liabilities rows: indented by level, groups bold on the light colour, negatives red.
  tree: boolean;
}) {
  const { main, light, contrast } = colors(organization);
  const organizationName = organization.name || t.organization;
  const projectName = project.name || t.project;
  const headerCell = `background:${main};color:${contrast}`;

  // Web <PdfPage size='A4'>: the organization's letterhead; PdfLogo gives way to its header.
  const letterhead = getLetterhead(organization);
  const logo = letterhead.header
    ? ''
    : organization.logo_path
      ? `<img class="logo" src="${esc(organization.logo_path)}" />`
      : `<div class="major">${esc(organization.name)}</div>`;

  const body = rows.length
    ? rows
        .map((row, index) => {
          const background = tree && row.isGroup ? light : index % 2 === 0 ? '#FFFFFF' : light;
          const weight = tree && row.isGroup ? 'bold' : 'normal';
          const indent = tree ? 4 + (row.level ?? 0) * 10 : 2;
          const amountColor = tree && row.value < 0 ? ';color:#D32F2F' : '';
          const cellStyle = `background:${background};font-weight:${weight}`;
          const labelStyle = `${cellStyle};padding-left:${indent}px`;
          const amountStyle = `${cellStyle};text-align:right${amountColor}`;

          return `
            <tr>
              <td style="${labelStyle}">${esc(row.label)}</td>
              <td style="${amountStyle}">${esc(formatAmount(row.value))}</td>
            </tr>`;
        })
        .join('')
    : `<tr><td colspan="2" style="padding:10px">${esc(emptyMessage)}</td></tr>`;

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(`${documentTitle} | ${organizationName}`)}</title>
<style>
  @page { size: A4; margin: 30px; }
  body { font-family: Helvetica, Arial, sans-serif; color: #000; margin: 0; padding: 12px; }
  .row { display: flex; flex-direction: row; }
  .head { margin-bottom: 20px; align-items: flex-start; }
  .logo { max-width: 100%; max-height: 70px; }
  .major { font-size: 12px; padding: 3px; }
  .mid { font-size: 10px; padding: 2px; }
  table { width: 100%; border-collapse: separate; border-spacing: 1px 0; table-layout: fixed; }
  th, td { font-size: 8px; padding: 2px; text-align: left; word-wrap: break-word; }
  th { font-weight: bold; }
  tr { page-break-inside: avoid; }
  ${letterheadCss(letterhead, '30px')}
</style></head>
<body>${letterheadBody(
    letterhead,
    `
  <div class="row head">
    <div style="flex:1;max-width:${organization.logo_path ? 130 : 250}px">${logo}</div>
    <div style="flex:1;text-align:right">
      <div class="major" style="color:${main}">${esc(heading)}</div>
      <div class="mid">${esc(projectName)}</div>
    </div>
  </div>
  <div style="margin-bottom:12px">
    <div class="mid" style="color:${main}">${esc(t.asAt)}</div>
    <div class="mid">${esc(dayjs().format('DD MMM YYYY, HH:mm'))}</div>
  </div>
  <table>
    <colgroup><col style="width:66.67%" /><col style="width:33.33%" /></colgroup>
    <thead><tr>
      <th style="${headerCell}">${esc(firstColumn)}</th>
      <th style="${headerCell};text-align:right">${esc(currencyCode || t.amount)}</th>
    </tr></thead>
    <tbody>
      ${body}
      <tr>
        <th style="${headerCell}">${esc(t.total)}</th>
        <th style="${headerCell};text-align:right">${esc(formatAmount(total))}</th>
      </tr>
    </tbody>
  </table>
`
  )}</body></html>`;
}

// ProjectLiabilitiesPDF: the open tab's group / ledger rows.
export const projectLiabilitiesHtml = ({
  kind,
  ...document
}: SummaryDocument & { kind: LiabilityKind }) =>
  summaryHtml({
    ...document,
    documentTitle: t.projectLiabilitiesSummary,
    heading: kind === 'creditors' ? t.projectCreditors : t.projectDebtors,
    firstColumn: kind === 'creditors' ? t.creditors : t.debtors,
    emptyMessage: t.noLiabilitiesAvailable,
    tree: true,
  });

// ProjectInventoryValuePDF: one row per product category.
export const projectInventoryValueHtml = (document: SummaryDocument) =>
  summaryHtml({
    ...document,
    documentTitle: t.projectInventoryValueSummary,
    heading: t.projectInventoryValue,
    firstColumn: t.category,
    emptyMessage: t.noInventoryValuesAvailable,
    tree: false,
  });
