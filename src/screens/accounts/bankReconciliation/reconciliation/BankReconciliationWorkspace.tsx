import type { DrawerScreenProps } from '@react-navigation/drawer';
import {
  useIsFetching,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Button,
  Checkbox,
  Chip,
  Icon,
  IconButton,
  Menu,
  Portal,
  ProgressBar,
  Snackbar,
  Text,
  Tooltip,
} from 'react-native-paper';
import {
  bankReconciliationApi,
  type BankStatement,
  type ReconciliationMessage,
} from '../../../../api/modules/accounts/bankReconciliation/services';
import { useAuth } from '../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import type { DrawerParamList } from '../../../../navigation/AppDrawer';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import ReconciliationStatementReport from '../../reports/reconciliationStatement/ReconciliationStatementReport';
import {
  bankReconciliationKeys,
  reconciliationStatementKey,
  responseMessage,
} from '../bankReconciliationQueries';
import ImportStatementDialog from '../statementImport/ImportStatementDialog';
import DifferenceSummary from './DifferenceSummary';
import { formatAmount, formatDate } from './format';
import InlineAlert from '../../../../components/common/InlineAlert';
import LabeledInput from './LabeledInput';
import MatchedLineGroup from './MatchedLineGroup';
import UnmatchedJournalRow from './UnmatchedJournalRow';
import UnmatchedLineRow from './UnmatchedLineRow';

const t = dictionary.accountsExtra.bankReconciliation.workspace;

// The route param `bankAccountId` is web's [bankAccountId] page segment.
type Props = DrawerScreenProps<DrawerParamList, 'BankReconciliationWorkspace'>;

type BulkAction = {
  label: string;
  confirm: string;
  run: (ids: number[]) => Promise<ReconciliationMessage>;
};

type Confirmation = { title: string; message: string; onConfirm: () => void };

// Each row mounts its own picker, mutations and dialogs, so a long list renders in pages of 50
// (a first statement can list an account's whole history). "Select all" still covers every
// filtered row, not just the rendered ones.
const PAGE_SIZE = 50;

// What the search matches in an amount: the plain number and both formatted spellings.
const amountText = (amount: unknown): string => {
  const value = Number(amount);
  if (!Number.isFinite(value)) return '';
  const abs = Math.abs(value);
  return `${abs} ${formatAmount(abs)} ${formatAmount(abs).replace(/,/g, '')}`;
};

const statementOption = (statement: BankStatement) =>
  format(t.statementOption, {
    from: formatDate(statement.statement_date_from),
    to: formatDate(statement.statement_date_to),
    status: statement.status,
    unmatched:
      (statement.unmatched_lines_count ?? 0) > 0
        ? format(t.statementUnmatched, { count: statement.unmatched_lines_count ?? 0 })
        : '',
  });

// Port of live-repo accounts/bankReconciliation/reconciliation/BankReconciliationWorkspace.tsx
// (the /accounts/bank-reconciliation/[bankAccountId] page). Drawer screens stay mounted, so the
// workspace is keyed by the account: opening another account starts from a clean state.
export function BankReconciliationWorkspace({ route }: Props) {
  const { bankAccountId } = route.params;
  return <Workspace key={bankAccountId} bankAccountId={bankAccountId} />;
}

function Workspace({ bankAccountId }: { bankAccountId: number }) {
  const { palette } = useAppTheme();
  const { authOrganization, checkOrganizationPermission } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();

  const canCreate = checkOrganizationPermission(PERMISSIONS.BANK_RECONCILIATION_CREATE);
  const canEdit = checkOrganizationPermission(PERMISSIONS.BANK_RECONCILIATION_EDIT);
  const canDelete = checkOrganizationPermission(PERMISSIONS.BANK_RECONCILIATION_DELETE);

  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [statementReportOpen, setStatementReportOpen] = useState(false);
  const [statementMenuOpen, setStatementMenuOpen] = useState(false);
  const [tab, setTab] = useState(0);
  // null = "whichever statement the workspace defaults to" (the latest one). Set once the user
  // picks a different statement, otherwise an older, never-completed statement becomes
  // unreachable the moment a newer one is imported.
  const [selectedStatementId, setSelectedStatementId] = useState<number | null>(null);
  // Narrow what the tabs list. View-only: the difference above is always computed from the
  // whole statement, so filtering can't hide a real gap.
  const [dateFrom, setDateFrom] = useState<string | null>(null);
  const [dateTo, setDateTo] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  // Rows ticked for a bulk action — ids of whatever the current tab lists. Cleared on any
  // tab/statement change so a selection never leaks into a different list.
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [notice, setNotice] = useState('');
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [pulling, setPulling] = useState(false);

  // Web resets the page count whenever the tab, statement or filters change.
  const pagingKey = JSON.stringify([tab, selectedStatementId, dateFrom, dateTo, search]);
  const [paging, setPaging] = useState({ key: pagingKey, count: PAGE_SIZE });
  const shown = paging.key === pagingKey ? paging.count : PAGE_SIZE;

  // Any save in flight, or the workspace still reloading after one. The lists are locked for
  // that whole window: acting on a row that is about to change risks a double match or a stale
  // difference.
  const mutating = useIsMutating();
  const refreshing = useIsFetching({
    queryKey: bankReconciliationKeys.workspace(organizationId, bankAccountId),
  });
  const busy = mutating > 0 || refreshing > 0;

  // ===== Queries =====
  const workspaceQuery = useQuery({
    queryKey: [
      ...bankReconciliationKeys.workspace(organizationId, bankAccountId),
      selectedStatementId,
    ],
    queryFn: () =>
      bankReconciliationApi.reconciliationWorkspace(
        bankAccountId,
        selectedStatementId ? { statement_id: selectedStatementId } : {}
      ),
    retry: false,
  });
  const { data, isLoading, isError, error } = workspaceQuery;

  const statementsQuery = useQuery({
    queryKey: bankReconciliationKeys.statements(organizationId, bankAccountId),
    queryFn: () => bankReconciliationApi.listStatements(bankAccountId),
  });
  const statements = statementsQuery.data?.statements ?? [];

  // The workspace and the statement list of this account; the accounts list ("last
  // reconciled").
  const invalidateAccount = () =>
    void queryClient.invalidateQueries({
      queryKey: bankReconciliationKeys.account(organizationId, bankAccountId),
    });
  const invalidateAccountsList = () =>
    void queryClient.invalidateQueries({
      queryKey: bankReconciliationKeys.bankAccounts(organizationId),
    });

  // ===== Statement actions =====
  const completeMutation = useMutation({
    mutationFn: (statementId: number) => bankReconciliationApi.completeStatement(statementId),
    onSuccess: (result) => {
      setNotice(result.message || t.completeSuccess);
      invalidateAccount();
      invalidateAccountsList();
    },
    onError: (mutationError) => setNotice(responseMessage(mutationError, t.completeFailed)),
  });

  const reopenMutation = useMutation({
    mutationFn: (statementId: number) => bankReconciliationApi.reopenStatement(statementId),
    onSuccess: (result) => {
      setNotice(result.message || t.reopenSuccess);
      invalidateAccount();
      invalidateAccountsList();
    },
    onError: (mutationError) => setNotice(responseMessage(mutationError, t.reopenFailed)),
  });

  const deleteStatementMutation = useMutation({
    mutationFn: (statementId: number) => bankReconciliationApi.deleteStatement(statementId),
    onSuccess: (result) => {
      setNotice(result.message || t.deleteSuccess);
      setSelectedStatementId(null);
      invalidateAccount();
      invalidateAccountsList();
    },
    onError: (mutationError) => setNotice(responseMessage(mutationError, t.deleteFailed)),
  });

  // ===== Row actions of the Ignored and Outstanding tabs =====
  const unignoreMutation = useMutation({
    mutationFn: (lineId: number) => bankReconciliationApi.unignoreLine(lineId),
    onSuccess: (result) => {
      setNotice(result.message || t.restoreSuccess);
      invalidateAccount();
    },
    onError: (mutationError) => setNotice(responseMessage(mutationError, t.restoreFailed)),
  });

  const unmarkOutstandingMutation = useMutation({
    mutationFn: (itemId: number) => bankReconciliationApi.unmarkOutstanding(itemId),
    onSuccess: (result) => {
      setNotice(result.message || t.unmarkSuccess);
      invalidateAccount();
    },
    onError: (mutationError) => setNotice(responseMessage(mutationError, t.unmarkFailed)),
  });

  // ===== Bulk actions =====
  const bulkMutation = useMutation({
    mutationFn: (action: () => Promise<ReconciliationMessage>) => action(),
    onSuccess: (result) => {
      setNotice(result.message || t.bulkSuccess);
      setSelectedIds([]);
      invalidateAccount();
    },
    onError: (mutationError) => setNotice(responseMessage(mutationError, t.bulkFailed)),
  });

  const toggleSelected = (id: number) =>
    setSelectedIds((previous) =>
      previous.includes(id) ? previous.filter((selected) => selected !== id) : [...previous, id]
    );

  const changeTab = (next: number) => {
    setTab(next);
    setSelectedIds([]);
  };

  const onRefresh = () => {
    setPulling(true);
    void Promise.all([workspaceQuery.refetch(), statementsQuery.refetch()]).finally(() =>
      setPulling(false)
    );
  };

  // Select-all box + action buttons above a tab's list. "All" means every row the current
  // filters leave visible, so the date/search filters double as the way to pick a large group.
  const renderBulkBar = (visibleIds: number[], actions: BulkAction[], locked: boolean) => {
    if (visibleIds.length === 0 || !canEdit) return null;
    const chosen = selectedIds.filter((id) => visibleIds.includes(id));
    const allChosen = chosen.length === visibleIds.length;
    return (
      <View style={[styles.bulkBar, { borderColor: palette.divider }]}>
        <Checkbox.Item
          mode="android"
          position="leading"
          disabled={locked}
          status={allChosen ? 'checked' : chosen.length > 0 ? 'indeterminate' : 'unchecked'}
          label={
            chosen.length > 0
              ? format(t.selectedCount, { count: chosen.length })
              : format(t.selectAll, { count: visibleIds.length })
          }
          labelVariant="bodyMedium"
          style={styles.selectAll}
          onPress={() => setSelectedIds(allChosen ? [] : visibleIds)}
        />
        {actions.map((action, index) => (
          <Button
            key={index}
            mode="outlined"
            compact
            disabled={locked || chosen.length === 0}
            onPress={() =>
              setConfirmation({
                title:
                  chosen.length === 1
                    ? format(t.bulkTitleOne, { action: action.label })
                    : format(t.bulkTitleMany, { action: action.label, count: chosen.length }),
                message: action.confirm,
                onConfirm: () => bulkMutation.mutate(() => action.run(chosen)),
              })
            }
          >
            {action.label}
          </Button>
        ))}
      </View>
    );
  };

  const rowCheckbox = (id: number, locked: boolean) => (
    <Checkbox.Android
      disabled={locked}
      status={selectedIds.includes(id) ? 'checked' : 'unchecked'}
      accessibilityLabel={t.selectRow}
      onPress={() => toggleSelected(id)}
    />
  );

  const bankAccount = data?.bank_account;

  let mainContent: React.ReactNode;

  if (isLoading) {
    // Rendered inline (not as an early return) so the import dialog below stays mounted
    // through this state too.
    mainContent = <ActivityIndicator style={styles.loading} />;
  } else if (isError) {
    mainContent = (
      <View style={styles.section}>
        <InlineAlert severity="info">{responseMessage(error, t.noStatement)}</InlineAlert>
        {canCreate ? (
          <Button mode="contained" icon="upload" onPress={() => setImportDialogOpen(true)}>
            {t.importStatement}
          </Button>
        ) : null}
      </View>
    );
  } else if (!data) {
    // A query paused while offline has neither data nor an error yet.
    mainContent = <ActivityIndicator style={styles.loading} />;
  } else {
    const { statement, book_balance, difference, amount_tolerance, suggestion_day_tolerance } =
      data;
    const allMatchedLines = data.matched_lines;
    const allUnmatchedLines = data.unmatched_lines;
    const allIgnoredLines = data.ignored_lines;
    const allUnmatchedJournals = data.unmatched_journals;
    const allOutstandingJournals = data.outstanding_journals;

    const terms = search
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
      .map((term) => term.replace(/,/g, ''));
    const filtersActive = Boolean(dateFrom || dateTo || terms.length);
    const from = dateFrom ? dayjs(dateFrom) : null;
    const to = dateTo ? dayjs(dateTo) : null;
    // Statement lines carry a date only (midnight), journals a full timestamp. A midnight value
    // is treated as the whole day, so picking a time on the same day doesn't drop that day's
    // statement lines.
    const inRange = (date: string | null | undefined) => {
      if (!from && !to) return true;
      const day = dayjs(date);
      const wholeDay = day.hour() === 0 && day.minute() === 0 && day.second() === 0;
      if (from && day.isBefore(wholeDay ? from.startOf('day') : from)) return false;
      if (to && day.isAfter(wholeDay ? to.endOf('day') : to)) return false;
      return true;
    };
    const matchesSearch = (...parts: unknown[]) => {
      if (!terms.length) return true;
      const haystack = parts.join(' ').toLowerCase().replace(/,/g, '');
      return terms.every((term) => haystack.includes(term));
    };
    const lineText = (line: {
      description?: string;
      reference?: string | null;
      amount: number;
    }) => [line.description, line.reference, amountText(line.amount)];
    const journalText = (journal: {
      description?: string;
      voucher_no?: string | null;
      counterparty?: string | null;
      comparable_amount?: number;
      amount?: number;
    }) => [
      journal.description,
      journal.voucher_no,
      journal.counterparty,
      amountText(journal.comparable_amount ?? journal.amount),
    ];

    const unmatchedLines = allUnmatchedLines.filter(
      (item) => inRange(item.line.line_date) && matchesSearch(...lineText(item.line))
    );
    const unmatchedJournals = allUnmatchedJournals.filter(
      (journal) => inRange(journal.journal_date) && matchesSearch(...journalText(journal))
    );
    const matchedLines = allMatchedLines.filter(
      (group) =>
        inRange(group.line.line_date) &&
        matchesSearch(
          ...lineText(group.line),
          ...(group.matches ?? []).flatMap((match) =>
            match.journal ? journalText(match.journal) : []
          )
        )
    );
    const ignoredLines = allIgnoredLines.filter(
      (line) => inRange(line.line_date) && matchesSearch(...lineText(line))
    );
    const outstandingJournals = allOutstandingJournals.filter(
      (journal) => inRange(journal.journal_date) && matchesSearch(...journalText(journal))
    );
    // Tab label: "shown/total" while a filter is hiding rows, plain count otherwise.
    const count = (visible: unknown[], total: unknown[]) =>
      filtersActive ? `${visible.length}/${total.length}` : `${total.length}`;
    const tolerance = amount_tolerance ?? 0.01;
    const isBalanced = Math.abs(Math.round(difference * 100) / 100) <= tolerance;
    const isCompleted = statement.status === 'completed';
    const empty = (message: string) => (
      <Text style={[styles.empty, { color: palette.textSecondary }]}>
        {filtersActive ? t.noFilterMatches : message}
      </Text>
    );

    const tabs = [
      {
        id: 'unmatchedLines',
        label: format(t.tabs.unmatchedLines, { count: count(unmatchedLines, allUnmatchedLines) }),
      },
      {
        id: 'unmatchedEntries',
        label: format(t.tabs.unmatchedEntries, {
          count: count(unmatchedJournals, allUnmatchedJournals),
        }),
      },
      {
        id: 'matched',
        label: format(t.tabs.matched, { count: count(matchedLines, allMatchedLines) }),
      },
      {
        id: 'ignored',
        label: format(t.tabs.ignored, { count: count(ignoredLines, allIgnoredLines) }),
      },
      {
        id: 'outstanding',
        label: format(t.tabs.outstanding, {
          count: count(outstandingJournals, allOutstandingJournals),
        }),
      },
    ];
    const tabTotal =
      [unmatchedLines, unmatchedJournals, matchedLines, ignoredLines, outstandingJournals][tab]
        ?.length ?? 0;
    const currentOption = statements.find((option) => option.id === statement.id) ?? statement;

    mainContent = (
      <View style={styles.section}>
        {/* ---- Account, statement and statement actions ---- */}
        <View style={styles.section}>
          <Text variant="headlineSmall" style={[styles.title, { color: palette.textPrimary }]}>
            {bankAccount?.ledger?.name}
          </Text>
          {statements.length > 1 ? (
            <Menu
              visible={statementMenuOpen}
              onDismiss={() => setStatementMenuOpen(false)}
              anchor={
                <Button
                  mode="outlined"
                  icon="chevron-down"
                  contentStyle={styles.reverse}
                  accessibilityLabel={t.selectStatement}
                  onPress={() => setStatementMenuOpen(true)}
                >
                  {statementOption(currentOption)}
                </Button>
              }
            >
              {statements.map((option) => (
                <Menu.Item
                  key={option.id}
                  title={statementOption(option)}
                  leadingIcon={option.id === statement.id ? 'check' : undefined}
                  onPress={() => {
                    setStatementMenuOpen(false);
                    setSelectedStatementId(option.id);
                    setSelectedIds([]);
                    setTab(0);
                  }}
                />
              ))}
            </Menu>
          ) : (
            <View style={styles.statementRow}>
              <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
                {format(t.statementPeriod, {
                  from: formatDate(statement.statement_date_from),
                  to: formatDate(statement.statement_date_to),
                })}
              </Text>
              <Chip
                compact
                mode="outlined"
                style={isCompleted ? { borderColor: palette.success } : undefined}
                textStyle={[
                  styles.chipText,
                  { color: isCompleted ? palette.success : palette.textPrimary },
                ]}
              >
                {statement.status}
              </Chip>
            </View>
          )}
          <View style={styles.actionsRow}>
            {/* The report for this account and statement, already generated. */}
            <Tooltip title={t.statementReport}>
              <IconButton
                icon="printer-outline"
                mode="outlined"
                accessibilityLabel={t.statementReport}
                onPress={() => {
                  // Matches made since it was last opened must show: a cached copy is reloaded.
                  void queryClient.invalidateQueries({
                    queryKey: reconciliationStatementKey(organizationId),
                    refetchType: 'none',
                  });
                  setStatementReportOpen(true);
                }}
              />
            </Tooltip>
            {/* Also offered on a completed statement: that's exactly when the next period's
                statement is imported. */}
            {canCreate ? (
              <Button mode="outlined" icon="upload" onPress={() => setImportDialogOpen(true)}>
                {t.importNewStatement}
              </Button>
            ) : null}
            {canDelete ? (
              <Button
                mode="outlined"
                icon="delete-outline"
                textColor={palette.error}
                style={{ borderColor: palette.error }}
                loading={deleteStatementMutation.isPending}
                disabled={deleteStatementMutation.isPending}
                onPress={() =>
                  setConfirmation({
                    title: t.deleteTitle,
                    message: t.deleteMessage,
                    onConfirm: () => deleteStatementMutation.mutate(statement.id),
                  })
                }
              >
                {t.deleteStatement}
              </Button>
            ) : null}
          </View>
        </View>

        <DifferenceSummary
          closingBalance={statement.closing_balance}
          bookBalance={book_balance}
          difference={difference}
          tolerance={tolerance}
          isCompleted={isCompleted}
        />

        {isCompleted && canDelete ? (
          <Button
            mode="outlined"
            icon="lock-open-outline"
            disabled={busy}
            loading={reopenMutation.isPending}
            onPress={() =>
              setConfirmation({
                title: t.reopenTitle,
                message: t.reopenMessage,
                onConfirm: () => reopenMutation.mutate(statement.id),
              })
            }
          >
            {t.reopen}
          </Button>
        ) : null}

        {!isCompleted && canEdit ? (
          <Button
            mode="contained"
            icon="check-circle-outline"
            buttonColor={palette.success}
            textColor={palette.primaryContrast}
            disabled={!isBalanced || busy}
            loading={completeMutation.isPending}
            onPress={() => completeMutation.mutate(statement.id)}
          >
            {t.complete}
          </Button>
        ) : null}

        {/* ---- Filters ---- */}
        <View style={styles.filters}>
          <View style={styles.dates}>
            <View style={styles.flex}>
              <DateTimeInput
                label={t.from}
                value={dateFrom}
                clearLabel={t.clearDate}
                onChange={setDateFrom}
              />
            </View>
            <View style={styles.flex}>
              <DateTimeInput
                label={t.to}
                value={dateTo}
                minDate={dateFrom}
                clearLabel={t.clearDate}
                onChange={setDateTo}
              />
            </View>
          </View>
          <LabeledInput
            label={t.search}
            placeholder={t.searchPlaceholder}
            icon="magnify"
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
          />
          {filtersActive ? (
            <View style={styles.end}>
              <Button
                compact
                onPress={() => {
                  setDateFrom(null);
                  setDateTo(null);
                  setSearch('');
                }}
              >
                {t.clearFilters}
              </Button>
            </View>
          ) : null}
        </View>

        {/* ---- Tabs (locked while anything is saving or reloading) ---- */}
        <View
          pointerEvents={busy ? 'none' : 'auto'}
          accessibilityState={{ busy }}
          style={[
            styles.panel,
            { borderColor: palette.divider, backgroundColor: palette.paper },
            busy && styles.busy,
          ]}
        >
          {busy ? <ProgressBar indeterminate color={palette.primary} /> : null}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.tabs, { borderColor: palette.divider }]}
          >
            {tabs.map(({ id, label }, index) => (
              <Chip
                key={id}
                selected={tab === index}
                showSelectedCheck={false}
                mode={tab === index ? 'flat' : 'outlined'}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === index }}
                onPress={() => changeTab(index)}
              >
                {label}
              </Chip>
            ))}
          </ScrollView>

          <View style={styles.tabContent}>
            {/* Web shows this as the tooltip of every action a completed statement switches
                off; a phone can't hover a disabled button, so it is spelled out once here. */}
            {isCompleted ? (
              <View style={styles.lockedHint}>
                <Icon source="lock-outline" size={16} color={palette.textSecondary} />
                <Text variant="bodySmall" style={[styles.flex, { color: palette.textSecondary }]}>
                  {t.lockedHint}
                </Text>
              </View>
            ) : null}

            {tab === 0 ? (
              <>
                {unmatchedLines.length === 0 ? empty(t.emptyUnmatchedLines) : null}
                {renderBulkBar(
                  unmatchedLines.map((item) => item.line.id),
                  [
                    {
                      label: t.ignoreSelected,
                      confirm: t.ignoreSelectedConfirm,
                      run: (ids) => bankReconciliationApi.ignoreLinesBulk(statement.id, ids),
                    },
                  ],
                  isCompleted
                )}
                {unmatchedLines.slice(0, shown).map((item) => (
                  <View key={item.line.id} style={styles.selectableRow}>
                    {rowCheckbox(item.line.id, isCompleted)}
                    <View style={styles.flex}>
                      <UnmatchedLineRow
                        bankAccountId={bankAccountId}
                        line={item.line}
                        suggestions={item.suggestions}
                        allUnmatchedJournals={allUnmatchedJournals}
                        bankAccountLedgerId={bankAccount?.ledger_id}
                        existingMatches={item.existing_matches}
                        remainingAmount={item.remaining_amount}
                        tolerance={tolerance}
                        locked={isCompleted}
                        onNotice={setNotice}
                      />
                    </View>
                  </View>
                ))}
              </>
            ) : null}

            {tab === 1 ? (
              <>
                {unmatchedJournals.length === 0 ? empty(t.emptyUnmatchedEntries) : null}
                {renderBulkBar(
                  unmatchedJournals.map((journal) => journal.id),
                  [
                    {
                      label: t.markOutstanding,
                      confirm: t.markOutstandingConfirm,
                      run: (ids) => bankReconciliationApi.markOutstandingBulk(bankAccountId, ids),
                    },
                  ],
                  isCompleted
                )}
                {unmatchedJournals.slice(0, shown).map((journal) => (
                  <View key={journal.id} style={styles.selectableRow}>
                    {rowCheckbox(journal.id, isCompleted)}
                    <View style={styles.flex}>
                      <UnmatchedJournalRow
                        bankAccountId={bankAccountId}
                        journal={journal}
                        allUnmatchedLines={allUnmatchedLines}
                        bankAccountLedgerId={bankAccount?.ledger_id}
                        existingMatches={journal.existing_matches}
                        remainingAmount={journal.remaining_amount}
                        tolerance={tolerance}
                        locked={isCompleted}
                        onNotice={setNotice}
                      />
                    </View>
                  </View>
                ))}
              </>
            ) : null}

            {tab === 2 ? (
              <>
                {matchedLines.length === 0 ? empty(t.emptyMatched) : null}
                {matchedLines.slice(0, shown).map((matchedLine) => (
                  <MatchedLineGroup
                    key={matchedLine.line.id}
                    bankAccountId={bankAccountId}
                    matchedLine={matchedLine}
                    suggestionDayTolerance={suggestion_day_tolerance}
                    locked={isCompleted}
                    onNotice={setNotice}
                  />
                ))}
              </>
            ) : null}

            {tab === 3 ? (
              <>
                {ignoredLines.length === 0 ? empty(t.emptyIgnored) : null}
                {renderBulkBar(
                  ignoredLines.map((line) => line.id),
                  [
                    {
                      label: t.restoreSelected,
                      confirm: t.restoreSelectedConfirm,
                      run: (ids) => bankReconciliationApi.unignoreLinesBulk(statement.id, ids),
                    },
                  ],
                  isCompleted
                )}
                {ignoredLines.slice(0, shown).map((line) => (
                  <View key={line.id} style={[styles.simpleRow, { borderColor: palette.divider }]}>
                    {rowCheckbox(line.id, isCompleted)}
                    <Text
                      variant="bodyMedium"
                      style={[styles.flex, { color: palette.textPrimary }]}
                    >
                      {`${formatDate(line.line_date)} — ${line.description} — ${formatAmount(
                        line.amount
                      )}`}
                    </Text>
                    {canEdit ? (
                      <Button
                        compact
                        disabled={
                          isCompleted ||
                          (unignoreMutation.isPending && unignoreMutation.variables === line.id)
                        }
                        loading={
                          unignoreMutation.isPending && unignoreMutation.variables === line.id
                        }
                        onPress={() => unignoreMutation.mutate(line.id)}
                      >
                        {t.restore}
                      </Button>
                    ) : null}
                  </View>
                ))}
              </>
            ) : null}

            {tab === 4 ? (
              <>
                <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                  {t.outstandingHelp}
                </Text>
                {outstandingJournals.length === 0 ? empty(t.emptyOutstanding) : null}
                {renderBulkBar(
                  outstandingJournals.map((journal) => journal.outstanding_item_id),
                  [
                    {
                      label: t.unmarkSelected,
                      confirm: t.unmarkSelectedConfirm,
                      run: (ids) => bankReconciliationApi.unmarkOutstandingBulk(bankAccountId, ids),
                    },
                  ],
                  isCompleted
                )}
                {outstandingJournals.slice(0, shown).map((journal) => {
                  const unmarking =
                    unmarkOutstandingMutation.isPending &&
                    unmarkOutstandingMutation.variables === journal.outstanding_item_id;
                  return (
                    <View
                      key={journal.id}
                      style={[styles.simpleRow, { borderColor: palette.divider }]}
                    >
                      {rowCheckbox(journal.outstanding_item_id, isCompleted)}
                      <View style={styles.flex}>
                        <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
                          {`${formatDate(journal.journal_date)} — ${
                            journal.description
                          } — ${formatAmount(journal.comparable_amount)}`}
                        </Text>
                        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                          {format(t.markedBy, {
                            name: journal.marked_by || t.unknownUser,
                            date: formatDate(journal.marked_at),
                          })}
                          {journal.outstanding_note
                            ? format(t.markedNote, { note: journal.outstanding_note })
                            : ''}
                        </Text>
                      </View>
                      {canEdit ? (
                        <Button
                          compact
                          disabled={isCompleted || unmarking}
                          loading={unmarking}
                          onPress={() =>
                            unmarkOutstandingMutation.mutate(journal.outstanding_item_id)
                          }
                        >
                          {t.unmark}
                        </Button>
                      ) : null}
                    </View>
                  );
                })}
              </>
            ) : null}

            {tabTotal > shown ? (
              <Button
                onPress={() => setPaging({ key: pagingKey, count: shown + PAGE_SIZE })}
                style={styles.showMore}
              >
                {format(t.showMore, { shown, total: tabTotal })}
              </Button>
            ) : null}
          </View>
        </View>
      </View>
    );
  }

  // The dialogs below render at this same position whichever branch produced mainContent, so
  // a successful first import (which flips the workspace out of its error state) never
  // unmounts the "Import Complete" screen.
  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={pulling} onRefresh={onRefresh} tintColor={palette.primary} />
        }
      >
        {mainContent}
      </ScrollView>

      {statementReportOpen && data?.statement ? (
        <ReconciliationStatementReport
          onClose={() => setStatementReportOpen(false)}
          bankAccountId={bankAccountId}
          from={data.statement.statement_date_from}
          to={data.statement.statement_date_to}
          standalone
        />
      ) : null}
      {importDialogOpen ? (
        <ImportStatementDialog
          bankAccountId={bankAccountId}
          savedColumnMap={bankAccount?.column_map}
          onClose={() => setImportDialogOpen(false)}
          onImported={() => setSelectedStatementId(null)}
        />
      ) : null}
      {confirmation ? (
        <ConfirmDialog
          visible
          title={confirmation.title}
          message={confirmation.message}
          confirmLabel={t.yes}
          onCancel={() => setConfirmation(null)}
          onConfirm={() => {
            confirmation.onConfirm();
            setConfirmation(null);
          }}
        />
      ) : null}
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  loading: { marginTop: 32 },
  section: { gap: 12 },
  title: { fontFamily: fonts.bold },
  flex: { flex: 1 },
  reverse: { flexDirection: 'row-reverse' },
  statementRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  chipText: { fontSize: 12 },
  actionsRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  filters: { gap: 8 },
  dates: { flexDirection: 'row', gap: 8 },
  end: { flexDirection: 'row', justifyContent: 'flex-end' },
  panel: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  busy: { opacity: 0.6 },
  tabs: { gap: 8, padding: 12, borderBottomWidth: 1 },
  tabContent: { padding: 12, gap: 4 },
  lockedHint: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  empty: { paddingVertical: 8 },
  bulkBar: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 8,
    marginBottom: 4,
    borderBottomWidth: 1,
  },
  selectAll: { paddingHorizontal: 0, paddingVertical: 4 },
  selectableRow: { flexDirection: 'row', alignItems: 'flex-start' },
  simpleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    borderTopWidth: 1,
  },
  showMore: { alignSelf: 'center', marginTop: 8 },
});
