// Port of the helpers live-repo production/reports repeats in each file (OutputReport, CostReport,
// ProductionOutputReportPdf, ProductionCostReportPdf): figures as Number(value || 0).toLocaleString
// with a fixed number of decimals, the report period, and the colours of the hub
// (ProductionReports: the organization's colours; the on-screen headings in the main colour, or
// '#29f096' when the theme is dark). Web formats with the browser's locale; mobile uses en-US, as
// the other report ports do.

import type { Organization } from '../../../auth/types';
import { documentColors } from '../../../components/documents/documentHtml';
import { readableDate } from '../../dashboard/format';

/** A figure as the backend sends it (a number, or a decimal as a string). */
export type Figure = number | string | null | undefined;

/** Web `Number(value || 0).toLocaleString(undefined, { min/max fraction digits })`. */
const fixed = (value: Figure, digits: number) =>
  Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

/**
 * Two decimals: every amount (web formatCurrency), and the cost report's quantities and unit
 * costs (its formatQuantity and formatUnitCost).
 */
export const twoDecimals = (value: Figure) => fixed(value, 2);

/** Three decimals: the output report's quantities, unit costs and value % (screen and PDF). */
export const threeDecimals = (value: Figure) => fixed(value, 3);

/**
 * Web `${readableDate(period?.from, true)}${separator}${readableDate(period?.to, true)}`. The PDFs
 * join the dates with ' - ', the Excel file names with ' – '.
 */
export const periodLabel = (
  period: { from?: string; to?: string } | undefined,
  separator: string
) => `${readableDate(period?.from, true)}${separator}${readableDate(period?.to, true)}`;

export type ReportColors = {
  main: string;
  light: string;
  contrast: string;
  /** Web headerColor: the on-screen headings, and the product summary's header row. */
  header: string;
};

/** Web ProductionReports: mainColor, lightColor, contrastText and headerColor. */
export const reportColors = (
  organization: Organization | undefined,
  isDark: boolean
): ReportColors => {
  const { main, light, contrast } = organization
    ? documentColors(organization)
    : { main: '#2113AD', light: '#bec5da', contrast: '#FFFFFF' };
  return { main, light, contrast, header: isDark ? '#29f096' : main };
};
