// Port of live-repo organizations/accessControlReports/{RolesPermissions,UsersRoles,
// ApprovalChains}PdfDocument.tsx: the three A4 portrait documents, written as HTML for
// DocumentViewer (a WebView on screen; expo-print makes the PDF from the same HTML). The page
// shell and PdfLogo come from the fuel reports' port of web's pdf-styles.
//
// Each document has web's head (the logo, or the organization's name when it has none; on the
// right the title in the main colour, then Printed By and Printed On) and one table under a header
// row in the main colour:
// - Roles & Permissions: Category | Permissions. Per role a band with its name and description,
//   then one row per permission category (its permissions joined with commas), or "No
//   permissions assigned".
// - Users vs Roles: Name | Email | Phone | Roles, Email and Phone only while "Show contact
//   details" is on. One row per user, the roles joined with commas or "No roles assigned".
// - Approval Chains: Process / Level | Approver Role. Per chain a band with its process type,
//   status and scope (its cost center, else its department, else All), then one row per level
//   in position order ("Level n — label" | the role, or "(role deleted)"), or "No levels
//   configured".
// No totals. Web numbers every page ("Page x of y"); expo-print cannot number pages from HTML, so
// the page numbers are left out.

import type {
  ReportApprovalChain,
  ReportRole,
  ReportUser,
} from '../../../api/modules/accessControlReports/types';
import type { Organization } from '../../../auth/types';
import { esc } from '../../../components/documents/documentHtml';
import { dictionary } from '../../../i18n';
import {
  logoHtml,
  printSize,
  reportDocument,
} from '../../fuelStations/reports/shared/fuelReportHtml';
import { categoryLabel, groupPermissionsByCategory } from './permissionCategory';

const t = dictionary.admin.accessControlReports;

/** DocumentViewer's printSize: web <Page size='A4'> (portrait). */
export const PRINT_SIZE = printSize('a4Portrait');

// Web's fixed colours.
const MUTED = '#6B7280';
const EMPTY = '#9AA5B1';
const BAND = '#EDE9E2';
const BAND_RULE = '#A9824C';

/** Web: odd rows #FAF9F6, even rows white. */
const stripe = (index: number) => (index % 2 === 1 ? '#FAF9F6' : '#FFFFFF');

/** These documents' own defaults for the organization's colours. */
const documentColors = (organization: Organization) => ({
  main: organization.settings?.main_color || '#1C2B3A',
  contrast: organization.settings?.contrast_text || '#FFFFFF',
});

/** What every document needs besides its rows. */
export type DocumentContext = {
  organization: Organization;
  /** The signed-in user (Printed By). */
  userName?: string;
  /** When the PDF was opened (Printed On). */
  printedOn: string;
};

/** A header cell: `flex` is web's flex share of the row. */
type Column = { label: string; flex: number };

/** The page: web's head, then the table (its header row once, at the top, as on web). */
function accessControlDocument({
  organization,
  userName,
  printedOn,
  title,
  columns,
  rows,
}: DocumentContext & { title: string; columns: Column[]; rows: string }) {
  const { main, contrast } = documentColors(organization);
  const totalFlex = columns.reduce((sum, column) => sum + column.flex, 0);
  const header = columns
    .map(
      (column) =>
        `<th style="width:${(column.flex / totalFlex) * 100}%;background:${main};color:${contrast}">${esc(column.label)}</th>`
    )
    .join('');

  return reportDocument({
    organization,
    title,
    page: 'a4Portrait',
    css: `
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .head { margin-bottom: 16px; align-items: flex-start; }
  th { border-right: 1px solid #FFFFFF; }
  .band td { padding: 4px; background: ${BAND}; border-top: 1.5px solid ${BAND_RULE}; }
  .band-title { font-size: 8px; padding: 1px; font-weight: bold; }
  .band-note { font-size: 5px; padding: 0.5px; color: ${MUTED}; }
  .empty { color: ${EMPTY}; font-style: italic; }`,
    body: `<div class="row head">
    <div style="flex:1;max-width:120px">${logoHtml(organization, 120)}</div>
    <div style="flex:1;text-align:right">
      <div class="major" style="color:${main}">${esc(title)}</div>
      <div class="min">${esc(`${t.reports.printedBy}: ${userName ?? ''}`)}</div>
      <div class="min">${esc(`${t.reports.printedOn}: ${printedOn}`)}</div>
    </div>
  </div>
  <table><tbody><tr>${header}</tr>${rows}</tbody></table>`,
  });
}

/** A row across the whole table in the muted italic of web's "nothing here" rows. */
const emptyRow = (columns: number, text: string) =>
  `<tr><td colspan="${columns}" class="empty">${esc(text)}</td></tr>`;

/** Web RolesPermissionsPdfDocument. */
export function rolesPermissionsHtml({
  roles,
  ...context
}: DocumentContext & { roles: ReportRole[] }) {
  const { main } = documentColors(context.organization);

  const rows = roles
    .map((role) => {
      const grouped = groupPermissionsByCategory(role.permissions || []);

      const band = `<tr class="band"><td colspan="2">
        <div class="band-title" style="color:${main}">${esc(role.name)}</div>
        ${role.description ? `<div class="band-note">${esc(role.description)}</div>` : ''}
      </td></tr>`;

      const groups =
        grouped.length === 0
          ? emptyRow(2, t.rolesPermissions.noPermissions)
          : grouped
              .map((group, index) => {
                const background = stripe(index);
                const names = group.permissions.map((permission) => permission.name).join(', ');
                return `<tr>
                  <td style="background:${background};color:${main};font-weight:bold">${esc(categoryLabel(group.category))}</td>
                  <td style="background:${background};color:${MUTED}">${esc(names)}</td>
                </tr>`;
              })
              .join('');

      return band + groups;
    })
    .join('');

  return accessControlDocument({
    ...context,
    title: t.tabs.rolesPermissions,
    columns: [
      { label: t.rolesPermissions.category, flex: 1.3 },
      { label: t.rolesPermissions.permissions, flex: 3 },
    ],
    rows,
  });
}

/** Web UsersRolesPdfDocument. */
export function usersRolesHtml({
  users,
  showContacts,
  ...context
}: DocumentContext & { users: ReportUser[]; showContacts: boolean }) {
  const nameFlex = showContacts ? 1.6 : 2.5;
  const rolesFlex = showContacts ? 2 : 3;

  const columns: Column[] = [
    { label: t.usersRoles.name, flex: nameFlex },
    ...(showContacts
      ? [
          { label: t.usersRoles.email, flex: 2 },
          { label: t.usersRoles.phone, flex: 1.2 },
        ]
      : []),
    { label: t.usersRoles.roles, flex: rolesFlex },
  ];

  const rows = users
    .map((user, index) => {
      const background = stripe(index);
      const cell = (value: string | undefined, color?: string) =>
        `<td style="background:${background};${color ? `color:${color}` : ''}">${esc(value)}</td>`;
      const roles = user.organization_roles?.length
        ? user.organization_roles.map((role) => role.name).join(', ')
        : t.usersRoles.noRoles;

      return `<tr>
        ${cell(user.name)}
        ${showContacts ? cell(user.email) + cell(user.phone) : ''}
        ${cell(roles, MUTED)}
      </tr>`;
    })
    .join('');

  return accessControlDocument({ ...context, title: t.tabs.usersRoles, columns, rows });
}

/** Web ApprovalChainsPdfDocument. */
export function approvalChainsHtml({
  chains,
  ...context
}: DocumentContext & { chains: ReportApprovalChain[] }) {
  const { main } = documentColors(context.organization);

  const rows = chains
    .map((chain) => {
      const scope = chain.cost_center?.name || chain.department?.name || t.reports.all;

      const band = `<tr class="band"><td colspan="2">
        <div class="band-title" style="color:${main}">${esc(chain.process_type)}&nbsp;&nbsp;·&nbsp;&nbsp;<span style="font-weight:normal;color:${MUTED}">${esc(`${chain.status} · ${t.reports.scope}: ${scope}`)}</span></div>
      </td></tr>`;

      const levels = chain.levels?.length
        ? [...chain.levels]
            .sort((a, b) => a.position_index - b.position_index)
            .map((level, index) => {
              const background = stripe(index);
              const name = `${t.approvalChains.level} ${level.position_index}${level.label ? ` — ${level.label}` : ''}`;
              return `<tr>
                <td style="background:${background}">${esc(name)}</td>
                <td style="background:${background}">${esc(level.role?.name || t.reports.roleDeleted)}</td>
              </tr>`;
            })
            .join('')
        : emptyRow(2, t.approvalChains.noLevels);

      return band + levels;
    })
    .join('');

  return accessControlDocument({
    ...context,
    title: t.tabs.approvalChains,
    columns: [
      { label: t.reports.processLevel, flex: 2.2 },
      { label: t.approvalChains.approverRole, flex: 1.8 },
    ],
    rows,
  });
}
