// Port of the Revenue and Budgets cards of live-repo projectManagement/projects/profile/dashboard/
// ProjectDashboard.jsx. Every amount is in the organization's base currency
// (GET /projects/{id}/dashboard-figures). The Revenue card shows only for a project with a client.
import React from 'react';
import type { ProjectDashboardFigures } from '../../../../../api/modules/projectManagement/types';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { formatCurrency } from './dashboardData';
import { CardLoading, DashboardCard, PercentBar, StatItem } from './dashboardUi';

const t = dictionary.projectManagement.dashboard;

type FigureCardProps = {
  figures?: ProjectDashboardFigures;
  loading: boolean;
  currencyCode?: string;
};

// Web progressiveRevenuePercent / budgetSpentPercent: 0 when the base figure is 0 or missing.
const percentOf = (part: unknown, whole: unknown) =>
  Number(whole) ? ((Number(part) || 0) / Number(whole)) * 100 : 0;

export function ProjectRevenueCard({ figures, loading, currencyCode }: FigureCardProps) {
  const { palette } = useAppTheme();

  const progressiveRevenuePercent = percentOf(figures?.progressive_revenue, figures?.contract_sum);
  // Uncertified revenue (work in progress): progressive less certified.
  const workInProgress =
    (Number(figures?.progressive_revenue) || 0) - (Number(figures?.certified_revenue) || 0);
  const negative = (value: unknown) => (Number(value) < 0 ? palette.error : undefined);

  return (
    <DashboardCard icon="cash" title={t.revenue}>
      {loading ? (
        <CardLoading />
      ) : (
        <>
          <StatItem
            label={t.contractSum}
            value={formatCurrency(figures?.contract_sum, currencyCode)}
          />
          <StatItem
            label={t.certifiedRevenue}
            value={formatCurrency(figures?.certified_revenue, currencyCode)}
          />
          <StatItem
            label={t.uncertifiedRevenue}
            value={formatCurrency(workInProgress, currencyCode)}
          />
          <StatItem
            label={t.progressiveRevenue}
            value={formatCurrency(figures?.progressive_revenue, currencyCode)}
          />
          <PercentBar label={t.progressRevenuePercent} percent={progressiveRevenuePercent} />
          <StatItem
            label={t.grossProfitToDate}
            value={formatCurrency(figures?.gross_profit_to_date, currencyCode)}
            valueColor={negative(figures?.gross_profit_to_date)}
          />
          <StatItem
            label={t.grossProfitPercentage}
            value={`${Number(figures?.gross_profit_percentage ?? 0).toFixed(2)}%`}
            valueColor={negative(figures?.gross_profit_percentage)}
          />
        </>
      )}
    </DashboardCard>
  );
}

export function ProjectBudgetCard({
  figures,
  loading,
  currencyCode,
  onOpenCommitments,
}: FigureCardProps & {
  // The Committed figure opens the commitments drill-down.
  onOpenCommitments: () => void;
}) {
  const { palette } = useAppTheme();

  const budgetSpentPercent = percentOf(figures?.cost_to_date, figures?.budget);

  return (
    <DashboardCard icon="wallet-outline" title={t.budgets}>
      {loading ? (
        <CardLoading />
      ) : (
        <>
          <StatItem label={t.totalBudget} value={formatCurrency(figures?.budget, currencyCode)} />
          <StatItem
            label={t.spentToDate}
            value={formatCurrency(figures?.cost_to_date, currencyCode)}
          />
          <StatItem
            label={t.remainingBudget}
            value={formatCurrency(figures?.remaining_budget, currencyCode)}
          />
          <StatItem
            label={t.committed}
            value={formatCurrency(figures?.committed_cost, currencyCode)}
            onPress={onOpenCommitments}
            accessibilityHint={dictionary.tooltips.clickForMoreDetails}
          />
          <PercentBar label={t.spentPercent} percent={budgetSpentPercent} />
          <StatItem
            label={t.availableBudget}
            value={formatCurrency(figures?.available_budget, currencyCode)}
            valueColor={Number(figures?.available_budget) < 0 ? palette.error : undefined}
          />
        </>
      )}
    </DashboardCard>
  );
}
