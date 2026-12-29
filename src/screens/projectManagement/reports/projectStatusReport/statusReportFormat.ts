// Port of the formatters of live-repo projectManagement/projectStatusReport/ProjectStatusReport.tsx
// (formatAmount, formatPercentage) and ProjectStatusReportPDF.tsx (money, percent): a missing
// figure shows as "—".

export const formatAmount = (value?: number | null) =>
  value == null
    ? '—'
    : Number(value).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

export const formatPercentage = (value?: number | null) =>
  value == null ? '—' : `${Number(value).toFixed(2)}%`;
