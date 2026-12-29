// Port of the data helpers inside live-repo projectManagement/projects/profile/dashboard/
// ProjectDashboard.jsx: the amount formatters, the creditors / debtors tree flattening and the
// inventory value rows. Shared by the dashboard cards, the document dialog, the PDFs and the
// Excel exports.
import dayjs from 'dayjs';
import type { Interval } from '../../../../../api/modules/dashboard/services';
import type { Project } from '../../../../../api/modules/projectManagement/types';
import type { Organization } from '../../../../../auth/types';

// ---------- Types ----------

export type LiabilityKind = 'creditors' | 'debtors';

// One ledger of GET /creditors-report or /debtors-report as the dashboard reads it (as_at mode).
export type LiabilityLedger = { id: number; name: string; amount: number };

// The ledger group tree the reports return, rooted at Accounts Payable (creditors) or Accounts
// Receivable (debtors).
export type LiabilityGroup = {
  id: number;
  name: string;
  amount: number;
  children?: LiabilityGroup[];
  ledgers?: LiabilityLedger[];
};

export type CreditorsReport = { creditors?: LiabilityGroup | null };
export type DebtorsReport = { debtors?: LiabilityGroup | null };

// A ledger plus the side it increases with: every creditor is AP (CR), every debtor AR (DR).
export type FlatLedger = LiabilityLedger & { increasesWith: 'DR' | 'CR' };

// One row of the summary documents (on screen, PDF, Excel). Liabilities rows carry the tree
// depth and whether the row is a group; inventory rows are one per product category.
export type SummaryRow = { label: string; value: number; level?: number; isGroup?: boolean };

// GET /accounts/inventory-value with group_by product_category.
export type InventoryValuePoint = {
  asOf: string;
  groupedValues?: Record<string, { balanceValue: number }>;
};

// One processed period: the categories' values (every category seen in any period, 0 when
// missing) and their sum. Web flattens these into { name, [category], 'Total Value' }.
export type InventoryTrendRow = {
  name: string;
  values: Record<string, number>;
  total: number;
};

// ---------- Formatting ----------

// Web toLocaleString('en-US', { 2 decimals }) for the tree, the totals and the documents.
export const formatAmount = (value: unknown) =>
  (Number(value) || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// Web formatCurrency / formatCurrencyIn: "<code> 1,234.50", the base currency by default.
// (Web formats with 'en-TZ', which groups and rounds the same way as 'en-US'.)
export const formatCurrency = (value: unknown, code?: string) =>
  `${code ? `${code} ` : ''}${formatAmount(value)}`;

// Web Number(x).toLocaleString(undefined, { maximumFractionDigits: 3 }) for quantities.
export const formatQuantity = (value: unknown) =>
  Number(value).toLocaleString('en-US', { maximumFractionDigits: 3 });

// Web dayjs(date).format('DD-MM-YYYY') for the commitments' dates.
export const formatDate = (value?: string | null) =>
  value ? dayjs(value).format('DD-MM-YYYY') : '';

// ---------- Request parameters ----------

// The project's cost center as web's cost_center_id array ([project.cost_center.id]).
export const projectCostCenterIds = (project: Project): number[] =>
  project.cost_center?.id != null ? [project.cost_center.id] : [];

// Web: the ledger statements and the inventory value start at the project's commencement date,
// or at the organization's recording start date when it has none.
export const projectStartDate = (project: Project, organization?: Organization) =>
  project.commencement_date
    ? dayjs(project.commencement_date).toISOString()
    : dayjs(organization?.recording_start_date).toISOString();

// ---------- Creditors / debtors ----------

// The reports come back grouped by the ledger-group hierarchy; the dashboard wants one flat list
// of ledgers (every group's own ledgers plus its subgroups', recursively).
export function flattenLedgers(
  node: LiabilityGroup | null | undefined,
  increasesWith: 'DR' | 'CR'
): FlatLedger[] {
  if (!node) return [];
  const own = (node.ledgers ?? []).map((ledger) => ({ ...ledger, increasesWith }));
  const nested = (node.children ?? []).flatMap((child) => flattenLedgers(child, increasesWith));
  return [...own, ...nested];
}

// Web sums the ledgers' amounts with +=.
export const sumLedgers = (ledgers: FlatLedger[]) =>
  ledgers.reduce((total, ledger) => total + (Number(ledger.amount) || 0), 0);

// Indented group / ledger rows for the documents: depth first, a group's subgroups before its
// own ledgers (the same order as the main Debtors / Creditors report's PDF).
export function flattenGroupRows(
  node: LiabilityGroup | null | undefined,
  level = 0,
  rows: SummaryRow[] = []
): SummaryRow[] {
  if (!node) return rows;
  rows.push({ label: node.name, value: node.amount, level, isGroup: true });
  (node.children ?? []).forEach((child) => flattenGroupRows(child, level + 1, rows));
  (node.ledgers ?? []).forEach((ledger) =>
    rows.push({ label: ledger.name, value: ledger.amount, level: level + 1, isGroup: false })
  );
  return rows;
}

// ---------- Inventory value ----------

// Web processInventoryValues: one row per period with every category seen in any period.
export function processInventoryValues(
  data: InventoryValuePoint[] | null | undefined,
  aggregateBy: Interval
): InventoryTrendRow[] {
  if (!data || data.length === 0) return [];

  const allCategories = Array.from(
    new Set(data.flatMap((item) => Object.keys(item.groupedValues ?? {})))
  );

  return data.map((item) => {
    const values: Record<string, number> = {};
    let total = 0;
    allCategories.forEach((category) => {
      const value = Number(item.groupedValues?.[category]?.balanceValue) || 0;
      values[category] = value;
      total += value;
    });

    return {
      name: aggregateBy === 'day' ? dayjs(item.asOf).format('ddd, MMM D, YYYY') : item.asOf,
      values,
      total,
    };
  });
}

// The card and the document show the latest period: one row per category.
export const inventorySnapshotRows = (snapshot?: InventoryTrendRow): SummaryRow[] =>
  snapshot ? Object.entries(snapshot.values).map(([label, value]) => ({ label, value })) : [];
