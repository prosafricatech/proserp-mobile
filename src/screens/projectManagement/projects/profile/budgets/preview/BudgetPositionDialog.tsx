import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Button,
  Chip,
  Divider,
  IconButton,
  Menu,
  ProgressBar,
  Searchbar,
  Text,
} from 'react-native-paper';
import {
  budgetsApi,
  type BudgetListRow,
  type BudgetPositionItem,
} from '../../../../../../api/modules/accounts/budgets/services';
import { useAuth } from '../../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../../components/common/FullScreenDialog';
import { ErrorState } from '../../../../../../components/common/ScreenState';
import { dictionary, format } from '../../../../../../i18n';
import { fonts, type Palette } from '../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../theme/ThemeProvider';
import LedgerStatementDialog, {
  type LedgerStatementFilters,
} from '../../../../../accounts/ledgers/list/ledgerStatement/LedgerStatementDialog';
import { budgetKeys } from '../budgetQueries';
import { formatAmount } from '../budgetAmounts';

const t = dictionary.accountsExtra.budgets;
const tips = dictionary.tooltips;

type TypeFilter = BudgetPositionItem['type'];
type SortKey =
  | 'budgeted_amount'
  | 'committed_amount'
  | 'spent_amount'
  | 'budget_minus_spent'
  | 'remaining_amount';
type PositionRow = BudgetPositionItem & { budget_minus_spent: number };

// Web SORT_OPTIONS ("Sort: Budgeted", ...).
const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'budgeted_amount', label: t.details.budgeted },
  { value: 'committed_amount', label: t.details.committed },
  { value: 'spent_amount', label: t.details.spent },
  { value: 'budget_minus_spent', label: t.position.budgetMinusSpent },
  { value: 'remaining_amount', label: t.details.available },
];

const percentageColor = (percentage: number, palette: Palette) =>
  percentage === Infinity || percentage >= 100 ? palette.error : palette.primary;

// Web PercentSpentIndicator (dense): "42%" or "unbudgeted" with a small bar.
function PercentSpentIndicator({ percentageSpent }: { percentageSpent: number }) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.indicator}>
      <Text variant="bodySmall" style={{ color: palette.textPrimary }}>
        {percentageSpent === Infinity ? t.details.unbudgeted : `${percentageSpent.toFixed(0)}%`}
      </Text>
      <View style={styles.indicatorBar}>
        <ProgressBar
          progress={percentageSpent === Infinity ? 1 : Math.min(percentageSpent, 100) / 100}
          color={percentageColor(percentageSpent, palette)}
          style={styles.smallBar}
        />
      </View>
    </View>
  );
}

// Web ItemDetails: budgeted quantity and rate against what was spent (products) or executed
// (subcontract tasks).
function ItemDetails({
  item,
  isProduct,
  baseCode,
}: {
  item: PositionRow;
  isProduct: boolean;
  baseCode?: string;
}) {
  const { palette } = useAppTheme();
  const currencyCode = item.currency || baseCode;
  const formatRate = (value?: number | null) => formatAmount(Number(value || 0), currencyCode);

  const spentQuantity = isProduct ? item.spent_quantity : item.executed_quantity;
  // Products: an average rate from what was spent over the quantity that spend covered.
  // Subcontract tasks: the subcontractor's contracted rate (quantity-weighted by the backend).
  const spentRate = isProduct
    ? spentQuantity
      ? Number(item.spent_amount) / spentQuantity
      : null
    : (item.executed_rate ?? null);

  const detail = (label: string, value: string) => (
    <View key={label} style={styles.detail}>
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
        {value}
      </Text>
    </View>
  );

  return (
    <View style={[styles.itemDetails, { backgroundColor: palette.background }]}>
      {detail(t.position.quantityBudgeted, `${item.quantity} ${item.unit_symbol || ''}`)}
      {detail(t.position.budgetedRate, formatRate(item.rate))}
      {detail(
        isProduct ? t.position.quantitySpent : t.position.quantityExecuted,
        `${spentQuantity} ${item.unit_symbol || ''}`
      )}
      {detail(
        isProduct ? t.position.averageSpentRate : t.position.executedRate,
        spentRate === null ? '-' : formatRate(spentRate)
      )}
    </View>
  );
}

type Props = {
  onClose: () => void;
  budget: Pick<BudgetListRow, 'id' | 'name' | 'start_date' | 'end_date' | 'cost_center_id'>;
  baseCurrency?: { code: string };
};

// Port of live-repo projectManagement/projects/profile/budgets/preview/BudgetPositionDialog.jsx
// (its small-screen layout): budgeted, committed, spent and available per product, ledger item
// and subcontract task, with type chips, search, sorting and the ledger statement of a ledger item.
export default function BudgetPositionDialog({ onClose, budget, baseCurrency }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('product');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('budgeted_amount');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [ledgerFilters, setLedgerFilters] = useState<LedgerStatementFilters | null>(null);
  const baseCode = baseCurrency?.code;

  // ---- Queries ----
  const positionQuery = useQuery({
    queryKey: budgetKeys.position(authOrganization?.organization.id, budget.id),
    queryFn: () => budgetsApi.position(budget.id),
  });
  const data = positionQuery.data;

  const items = useMemo<PositionRow[]>(
    () =>
      (data?.items || []).map((item) => ({
        ...item,
        budget_minus_spent: (item.budgeted_amount || 0) - (item.spent_amount || 0),
      })),
    [data]
  );

  const totals = useMemo(
    () =>
      items.reduce(
        (acc, item) => {
          acc.budgeted += item.budgeted_amount || 0;
          acc.spent += item.spent_amount || 0;
          acc.committed += item.committed_amount || 0;
          // The backend's remaining_amount is Budgeted - Spent - Stock On Hand; summed as is so it
          // matches the per-row Available figures.
          acc.available += item.remaining_amount || 0;
          return acc;
        },
        { budgeted: 0, spent: 0, committed: 0, available: 0 }
      ),
    [items]
  );
  const totalBudgetMinusSpent = totals.budgeted - totals.spent;
  const totalAvailable = totals.available;
  // % Spent is actual-only (not blended with Committed), as on web.
  const totalPercentageSpent = totals.budgeted ? (totals.spent / totals.budgeted) * 100 : 0;

  const typeCounts = useMemo(
    () =>
      items.reduce<Record<TypeFilter, number>>(
        (acc, item) => {
          acc[item.type] = (acc[item.type] || 0) + 1;
          return acc;
        },
        { product: 0, ledger: 0, subcontract_task: 0 }
      ),
    [items]
  );

  const visibleItems = useMemo(() => {
    let rows = items.filter((item) => item.type === typeFilter);

    if (search.trim()) {
      const keyword = search.trim().toLowerCase();
      rows = rows.filter(
        (item) =>
          item.name?.toLowerCase().includes(keyword) ||
          item.description?.toLowerCase().includes(keyword)
      );
    }

    return [...rows].sort((a, b) => {
      const aVal = a[sortBy] ?? 0;
      const bVal = b[sortBy] ?? 0;
      return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
    });
  }, [items, typeFilter, search, sortBy, sortDir]);

  const sortLabel = SORT_OPTIONS.find((option) => option.value === sortBy)?.label ?? '';

  const handleViewLedger = (item: PositionRow) =>
    setLedgerFilters({
      from: budget.start_date,
      to: budget.end_date,
      cost_center_ids: budget.cost_center_id ? [budget.cost_center_id] : 'all',
      ledger_id: item.ledger_id ?? undefined,
      ledgerName: item.ledger_name,
      increasesWith: 'DR',
      // Web's statement dialog switches this on whenever a caller passes filters.
      with_item_description: true,
    });

  // ---- Pieces ----
  const summaryStat = (label: string, value: string, valueColor?: string) => (
    <View key={label} style={styles.stat}>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={[styles.statValue, { color: valueColor || palette.textPrimary }]}>{value}</Text>
    </View>
  );

  const cardValue = (label: string, value: React.ReactNode, valueColor?: string) => (
    <View key={label} style={styles.cardCell}>
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      {typeof value === 'string' ? (
        <Text variant="bodyMedium" style={{ color: valueColor || palette.textPrimary }}>
          {value}
        </Text>
      ) : (
        value
      )}
    </View>
  );

  const typeChip = (value: TypeFilter, label: string) => (
    <Chip
      key={value}
      selected={typeFilter === value}
      showSelectedCheck={false}
      mode={typeFilter === value ? 'flat' : 'outlined'}
      onPress={() => setTypeFilter(value)}
    >
      {label}
    </Chip>
  );

  const renderItem = (item: PositionRow) => {
    const percentageSpent = item.budgeted_amount
      ? (Number(item.spent_amount) / item.budgeted_amount) * 100
      : Number(item.spent_amount) > 0
        ? Infinity
        : 0;
    const isProduct = item.type === 'product';
    const isExpandable = isProduct || item.type === 'subcontract_task';
    const hasLedgerStatement = item.type === 'ledger' && !!item.ledger_id;
    const rowKey = `${item.type}-${item.id}`;
    const isExpanded = expandedKey === rowKey;
    const negative = (value?: number) => ((value ?? 0) < 0 ? palette.error : undefined);

    return (
      <View
        key={rowKey}
        style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}
      >
        <View style={styles.cardHead}>
          <View style={styles.flex}>
            <Text numberOfLines={1} style={[styles.itemName, { color: palette.textPrimary }]}>
              {item.name}
            </Text>
            {item.description ? (
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {item.description}
              </Text>
            ) : null}
          </View>
          {hasLedgerStatement ? (
            <IconButton
              icon="receipt-text-outline"
              size={20}
              accessibilityLabel={tips.viewLedgerStatement}
              onPress={() => handleViewLedger(item)}
            />
          ) : null}
          {isExpandable ? (
            <IconButton
              icon={isExpanded ? 'chevron-up' : 'chevron-down'}
              size={20}
              accessibilityLabel={isExpanded ? t.mobile.hideItemDetails : t.mobile.showItemDetails}
              accessibilityState={{ expanded: isExpanded }}
              onPress={() => setExpandedKey(isExpanded ? null : rowKey)}
            />
          ) : null}
        </View>

        <Divider style={styles.divider} />

        <View style={styles.cardGrid}>
          {cardValue(t.details.budgeted, formatAmount(item.budgeted_amount, baseCode))}
          {cardValue(t.details.committed, formatAmount(item.committed_amount, baseCode))}
          {cardValue(t.details.spent, formatAmount(item.spent_amount, baseCode))}
          {cardValue(
            t.position.budgetMinusSpent,
            formatAmount(item.budget_minus_spent, baseCode),
            negative(item.budget_minus_spent)
          )}
          {cardValue(
            t.details.available,
            formatAmount(item.remaining_amount, baseCode),
            negative(item.remaining_amount)
          )}
          {cardValue(
            t.details.percentSpent,
            <PercentSpentIndicator percentageSpent={percentageSpent} />
          )}
        </View>

        {isExpandable && isExpanded ? (
          <ItemDetails item={item} isProduct={isProduct} baseCode={baseCode} />
        ) : null}
      </View>
    );
  };

  return (
    <FullScreenDialog
      title={`${t.position.title}${budget?.name ? ` (${budget.name})` : ''}`}
      closeLabel={t.common.close}
      onDismiss={onClose}
      loading={positionQuery.isPending}
      footer={<Button onPress={onClose}>{t.common.close}</Button>}
    >
      {positionQuery.isError && !data ? (
        <ErrorState error={positionQuery.error} onRetry={() => void positionQuery.refetch()} />
      ) : (
        <>
          {data?.process_approval_active === false ? (
            <View style={[styles.alert, { borderColor: palette.info }]}>
              <Text style={{ color: palette.textPrimary }}>{t.position.processApprovalNote}</Text>
            </View>
          ) : null}

          {/* Summary */}
          <View style={styles.summary}>
            {summaryStat(t.details.budgeted, formatAmount(totals.budgeted, baseCode))}
            {summaryStat(t.details.committed, formatAmount(totals.committed, baseCode))}
            {summaryStat(t.details.spent, formatAmount(totals.spent, baseCode))}
            {summaryStat(
              t.position.budgetMinusSpent,
              formatAmount(totalBudgetMinusSpent, baseCode),
              totalBudgetMinusSpent < 0 ? palette.error : undefined
            )}
            {summaryStat(
              t.details.available,
              formatAmount(totalAvailable, baseCode),
              totalAvailable < 0 ? palette.error : undefined
            )}
            <View style={styles.stat}>
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {t.details.percentSpent}
              </Text>
              <Text style={[styles.statValue, { color: palette.textPrimary }]}>
                {`${totalPercentageSpent.toFixed(1)}%`}
              </Text>
              <ProgressBar
                progress={Math.min(totalPercentageSpent, 100) / 100}
                color={percentageColor(totalPercentageSpent, palette)}
                style={styles.totalBar}
              />
            </View>
          </View>

          {/* Controls */}
          <View style={styles.chips}>
            {typeChip('product', format(t.position.products, { count: typeCounts.product }))}
            {typeChip('ledger', format(t.position.ledgerItems, { count: typeCounts.ledger }))}
            {data?.has_subcontract_tasks
              ? typeChip(
                  'subcontract_task',
                  format(t.position.subcontract, { count: typeCounts.subcontract_task })
                )
              : null}
          </View>
          <Searchbar
            placeholder={t.position.searchPlaceholder}
            value={search}
            onChangeText={setSearch}
            style={{ backgroundColor: palette.paper }}
          />

          {/* Sort: web's mobile control (column headers don't apply to cards). */}
          <View style={styles.sortRow}>
            <Menu
              visible={sortMenuOpen}
              onDismiss={() => setSortMenuOpen(false)}
              anchor={
                <Button
                  mode="outlined"
                  icon="sort"
                  style={styles.flex}
                  onPress={() => setSortMenuOpen(true)}
                >
                  {format(t.position.sortBy, { label: sortLabel })}
                </Button>
              }
            >
              {SORT_OPTIONS.map((option) => (
                <Menu.Item
                  key={option.value}
                  leadingIcon={option.value === sortBy ? 'check' : undefined}
                  title={format(t.position.sortBy, { label: option.label })}
                  onPress={() => {
                    setSortMenuOpen(false);
                    setSortBy(option.value);
                  }}
                />
              ))}
            </Menu>
            <IconButton
              icon={sortDir === 'asc' ? 'chevron-up' : 'chevron-down'}
              accessibilityLabel={
                sortDir === 'asc' ? t.mobile.sortAscending : t.mobile.sortDescending
              }
              onPress={() => setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
            />
          </View>

          {visibleItems.length === 0 ? (
            <View style={[styles.alert, { borderColor: palette.info }]}>
              <Text style={{ color: palette.textPrimary }}>{t.position.noItemsMatch}</Text>
            </View>
          ) : (
            visibleItems.map(renderItem)
          )}
        </>
      )}

      {ledgerFilters ? (
        <LedgerStatementDialog
          commingFilters={ledgerFilters}
          onClose={() => setLedgerFilters(null)}
        />
      ) : null}
    </FullScreenDialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  alert: { borderWidth: 1, borderRadius: 10, padding: 12 },
  summary: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  stat: { flexBasis: '50%', paddingRight: 8, gap: 2 },
  statValue: { fontFamily: fonts.semiBold, fontSize: 16 },
  totalBar: { height: 8, borderRadius: 4, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  card: { borderWidth: 1, borderRadius: 10, padding: 12 },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  itemName: { fontFamily: fonts.semiBold },
  divider: { marginVertical: 8 },
  cardGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  cardCell: { flexBasis: '50%', paddingRight: 8, gap: 2 },
  indicator: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  indicatorBar: { width: 70 },
  smallBar: { height: 6, borderRadius: 3 },
  itemDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
  },
  detail: { gap: 2 },
});
