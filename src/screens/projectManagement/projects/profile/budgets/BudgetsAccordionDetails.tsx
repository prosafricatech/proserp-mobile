import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Button, Chip, IconButton, ProgressBar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import {
  budgetsApi,
  type BudgetDetails,
  type BudgetExpense,
  type BudgetListRow,
} from '../../../../../api/modules/accounts/budgets/services';
import type { LedgerOption } from '../../../../../api/modules/accounts/ledgers/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import { Loading } from '../../../../../components/common/ScreenState';
import { dictionary } from '../../../../../i18n';
import { fonts, type Palette } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import LedgerStatementDialog, {
  type LedgerStatementFilters,
} from '../../../../accounts/ledgers/list/ledgerStatement/LedgerStatementDialog';
import { useCurrencies } from '../../../../masters/currencies/currencyQueries';
import BudgetCommittedDialog from './BudgetCommittedDialog';
import { formatAmount } from './budgetAmounts';
import BudgetsDocumentDialog from './BudgetsDocumentDialog';
import { budgetKeys } from './budgetQueries';
import ExpenseLedgersFilter from './ExpenseLedgersFilter';
import BudgetPositionDialog from './preview/BudgetPositionDialog';
import { normalizeBudgetDetails } from './preview/budgetPreviewUtils';

const t = dictionary.accountsExtra.budgets;
const tips = dictionary.tooltips;

const percentageColor = (percentage: number, palette: Palette) =>
  percentage === Infinity || percentage >= 100 ? palette.error : palette.primary;

type Props = {
  budget: BudgetListRow;
  expanded: boolean;
  onNotice: (message: string) => void;
  // Web reads the project from useProjectProfile() (empty outside a project). Accounts > Budgets
  // passes nothing; the project's Budgets tab passes the project's id for its tasks.
  projectId?: number;
};

// Port of live-repo projectManagement/projects/profile/budgets/BudgetsAccordionDetails.jsx: the
// expanded budget — expense filter, totals, the item-wise position and the budget document, and
// one card per expense ledger whose Budgeted / Committed / Spent figures open their drill-downs.
export default function BudgetsAccordionDetails({ budget, expanded, onNotice, projectId }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  // Web useCurrencySelect(): the base currency formats every amount.
  const currencies = useCurrencies();
  const baseCurrency = currencies.find((currency) => currency.is_base === 1);
  const [selectedLedgers, setSelectedLedgers] = useState<LedgerOption[]>([]);
  const [ledgerFilters, setLedgerFilters] = useState<LedgerStatementFilters | null>(null);
  const [budgetedPdfDetails, setBudgetedPdfDetails] = useState<BudgetDetails | null>(null);
  const [loadingBudgetedLedgerId, setLoadingBudgetedLedgerId] = useState<number | null>(null);
  const [committedDialogItem, setCommittedDialogItem] = useState<BudgetExpense | null>(null);
  const [openBudgetsDialog, setOpenBudgetsDialog] = useState(false);
  const [openPositionDialog, setOpenPositionDialog] = useState(false);
  const baseCode = baseCurrency?.code;

  // ---- Queries ----
  const detailsQuery = useQuery({
    queryKey: budgetKeys.details(organization?.id, budget.id),
    queryFn: () => budgetsApi.details(budget.id),
    enabled: !!expanded,
  });
  const budgetItemsDetails = detailsQuery.data;

  // ---- Totals of the (filtered) expense ledgers ----
  // Web filters by ledger name, not id.
  const searchQueryNames = selectedLedgers.map((ledger) => ledger.name);
  const filteredExpenses =
    budgetItemsDetails?.expenses_budgeted?.filter(
      (expense) => searchQueryNames.length === 0 || searchQueryNames.includes(expense.name)
    ) ?? [];

  const totalBudgetedAmount = filteredExpenses.reduce((total, item) => total + item?.budgeted, 0);
  const totalSpentAmount = filteredExpenses.reduce((total, item) => total + item?.spent, 0);
  const totalCommittedAmount = filteredExpenses.reduce(
    (total, item) => total + (item?.committed || 0),
    0
  );
  // Available = Budgeted - Spent - Stock On Hand (backend-computed per ledger, summed here), not
  // the full Committed figure: unreceived orders and unpaid expenses stay visible only in Committed.
  const totalAvailableAmount = filteredExpenses.reduce(
    (total, item) => total + (item?.available ?? 0),
    0
  );

  // ---- Drill-downs ----
  const handleViewLedger = (item: BudgetExpense) =>
    setLedgerFilters({
      from: budget.start_date,
      to: budget.end_date,
      cost_center_ids: budget.cost_center_id ? [budget.cost_center_id] : 'all',
      ledger_id: item.ledger_id,
      ledgerName: item.name,
      increasesWith: item.increasesWith,
      // Web's statement dialog switches this on whenever a caller passes filters.
      with_item_description: true,
    });

  const handleViewBudgeted = async (item: BudgetExpense) => {
    setLoadingBudgetedLedgerId(item.ledger_id);
    try {
      const response = await budgetsApi.budgetedCostItems(budget.id, item.ledger_id);
      setBudgetedPdfDetails(normalizeBudgetDetails(response, item.name));
    } catch (error) {
      // Web only logs this error; mobile tells the user.
      onNotice(getErrorMessage(error, t.mobile.budgetedLoadFailed));
    } finally {
      setLoadingBudgetedLedgerId(null);
    }
  };

  // ---- Pieces ----
  const summaryStat = (label: string, value: string, valueColor?: string) => (
    <View key={label} style={styles.stat}>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={[styles.statValue, { color: valueColor || palette.textPrimary }]}>{value}</Text>
    </View>
  );

  // A tappable figure (web: the amount with a "click to view" tooltip).
  const figure = (
    label: string,
    hint: string,
    value: string,
    onPress: () => void,
    busy = false
  ) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      accessibilityHint={hint}
      onPress={onPress}
      disabled={busy}
      style={styles.figure}
    >
      <Text style={[styles.flex, { color: palette.textSecondary }]}>{label}</Text>
      {busy ? (
        <ActivityIndicator size="small" color={palette.primary} />
      ) : (
        <Text style={[styles.figureValue, { color: palette.primary }]}>{value}</Text>
      )}
    </Pressable>
  );

  const expenseCard = (item: BudgetExpense, index: number) => {
    const committed = item?.committed || 0;
    const percentageSpent = item?.budgeted === 0 ? Infinity : (item?.spent / item?.budgeted) * 100;
    const color = percentageColor(percentageSpent, palette);
    const percentLabel =
      percentageSpent === Infinity ? t.details.unbudgeted : `${percentageSpent.toFixed(2)}%`;
    // Web LinearProgress clamps its value to 0–100 and fills the bar for unbudgeted spending.
    const progress =
      percentageSpent === Infinity ? 1 : Math.max(0, Math.min(percentageSpent, 100)) / 100 || 0;

    return (
      <View
        key={index}
        style={[styles.expense, { borderColor: palette.divider, backgroundColor: palette.paper }]}
      >
        <View style={styles.expenseHead}>
          <Text style={[styles.flex, styles.expenseName, { color: palette.textPrimary }]}>
            {item?.name}
          </Text>
          <Chip
            compact
            accessibilityLabel={`${t.details.percentSpent}: ${percentLabel}`}
            style={{ backgroundColor: color }}
            textStyle={{ color: palette.primaryContrast }}
          >
            {percentLabel}
          </Chip>
        </View>
        {figure(
          t.details.budgeted,
          tips.budgetedClickToView,
          formatAmount(item?.budgeted, baseCode),
          () => void handleViewBudgeted(item),
          loadingBudgetedLedgerId === item.ledger_id
        )}
        {figure(
          t.details.committed,
          tips.committedClickToView,
          formatAmount(committed, baseCode),
          () => setCommittedDialogItem(item)
        )}
        {figure(t.details.spent, tips.spentClickToView, formatAmount(item?.spent, baseCode), () =>
          handleViewLedger(item)
        )}
        <View accessible accessibilityLabel={tips.percentageSpent}>
          <ProgressBar progress={progress} color={color} style={styles.bar} />
        </View>
      </View>
    );
  };

  if (detailsQuery.isPending) {
    return <Loading />;
  }

  if (detailsQuery.isError && !budgetItemsDetails) {
    return (
      <View style={styles.errorBox}>
        <Text style={{ color: palette.error }}>
          {getErrorMessage(detailsQuery.error, t.mobile.loadFailed)}
        </Text>
        <Button onPress={() => void detailsQuery.refetch()}>
          {dictionary.masters.common.retry}
        </Button>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      {/* Filter */}
      <ExpenseLedgersFilter
        label={t.details.filterByExpense}
        value={selectedLedgers}
        onChange={setSelectedLedgers}
      />

      {/* Summary */}
      <View style={styles.summary}>
        {summaryStat(t.details.totalBudgeted, formatAmount(totalBudgetedAmount, baseCode))}
        {summaryStat(t.details.totalCommitted, formatAmount(totalCommittedAmount, baseCode))}
        {summaryStat(t.details.totalSpent, formatAmount(totalSpentAmount, baseCode))}
        {summaryStat(
          t.details.available,
          formatAmount(totalAvailableAmount, baseCode),
          totalAvailableAmount < 0 ? palette.error : undefined
        )}
        {summaryStat(
          t.details.percentageSpent,
          `${
            totalBudgetedAmount ? ((totalSpentAmount / totalBudgetedAmount) * 100).toFixed(2) : 0
          }%`
        )}
      </View>
      <View style={styles.actions}>
        <IconButton
          icon="table-large"
          size={20}
          accessibilityLabel={tips.viewItemWiseBudgetPosition}
          onPress={() => setOpenPositionDialog(true)}
        />
        <IconButton
          icon="eye-outline"
          size={20}
          accessibilityLabel={tips.viewBudgetDetails}
          onPress={() => setOpenBudgetsDialog(true)}
        />
      </View>

      {/* Expenses */}
      {filteredExpenses.length > 0 ? (
        filteredExpenses.map(expenseCard)
      ) : (
        <View style={[styles.alert, { borderColor: palette.info }]}>
          <Text style={{ color: palette.textPrimary }}>{t.details.noExpenses}</Text>
        </View>
      )}

      {/* Dialogs */}
      {openBudgetsDialog && budgetItemsDetails && organization ? (
        <BudgetsDocumentDialog
          onClose={() => setOpenBudgetsDialog(false)}
          budgetDetails={budgetItemsDetails}
          baseCurrency={baseCurrency}
          organization={organization}
          projectId={projectId}
        />
      ) : null}

      {openPositionDialog ? (
        <BudgetPositionDialog
          onClose={() => setOpenPositionDialog(false)}
          budget={budget}
          baseCurrency={baseCurrency}
        />
      ) : null}

      {ledgerFilters ? (
        <LedgerStatementDialog
          commingFilters={ledgerFilters}
          onClose={() => setLedgerFilters(null)}
        />
      ) : null}

      {budgetedPdfDetails && organization ? (
        <BudgetsDocumentDialog
          onClose={() => setBudgetedPdfDetails(null)}
          budgetDetails={budgetedPdfDetails}
          baseCurrency={baseCurrency}
          organization={organization}
          forceWithDetails
          projectId={projectId}
        />
      ) : null}

      {committedDialogItem ? (
        <BudgetCommittedDialog
          budgetId={budget.id}
          item={committedDialogItem}
          baseCurrency={baseCurrency}
          onClose={() => setCommittedDialogItem(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: 10 },
  summary: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  stat: { flexBasis: '50%', paddingRight: 8, gap: 2 },
  statValue: { fontFamily: fonts.semiBold, fontSize: 16 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end' },
  expense: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 2 },
  expenseHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  expenseName: { fontFamily: fonts.medium, fontSize: 15 },
  figure: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40 },
  figureValue: { fontFamily: fonts.medium },
  bar: { height: 10, borderRadius: 5, marginTop: 6 },
  alert: { borderWidth: 1, borderRadius: 10, padding: 12 },
  errorBox: { alignItems: 'center', gap: 8, paddingVertical: 12 },
});
