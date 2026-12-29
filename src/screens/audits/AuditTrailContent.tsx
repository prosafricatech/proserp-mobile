// Port of live-repo audits/AuditTrailPage.tsx below its AUDIT_READ gate (AuditTrail.tsx): the
// organization's activity and its auth trail, with web's filters, the rows grouped by request
// (AuditActionGroupCard), the entry dialog and a record's history.
//
// Web → mobile:
// - The title with web's fetching spinner, then the tabs (Organization Activity, Auth Trail) as a
//   chip row. Each tab is its own list, from its first page; the filters stay (web).
// - Keyword: the list's search bar. From, To, Action and Resource: the filter sheet, applied with
//   its Apply button (web applies each change at once). Web's Clear button: the sheet's Clear
//   filters (dates, action, resource) and the search bar's clear button (keyword).
// - Web's TablePagination (10, 20, 50 or 100 rows; 20 by default): ProsRqList loads pages of 20
//   as the list scrolls. The list answer is loose (rows in `data`, `rows` or the answer itself;
//   the total in `total`, `meta.total` or `count`), so fetchPage works out the last page from the
//   total, as web's page count does.
// - Web's filter state also has an actor (`user_id`) that no web control sets, so it is never
//   sent and has no control here either.

import { useIsFetching, useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Chip, Text } from 'react-native-paper';
import { auditTrailApi } from '../../api/modules/auditTrail/services';
import type { AuditQueryParams } from '../../api/modules/auditTrail/types';
import { useAuth } from '../../auth/AuthProvider';
import DateTimeInput from '../../components/form/DateTimeInput';
import ProsRqList, { type ProsRqPageRequest } from '../../components/list/ProsRqList';
import { dictionary } from '../../i18n';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';
import ClearableSelect from '../procurement/stores/shared/ClearableSelect';
import AuditActionGroupCard from './AuditActionGroupCard';
import AuditEntryDialog from './AuditEntryDialog';
import AuditHistoryDialog from './AuditHistoryDialog';
import {
  getRows,
  getTotal,
  groupByRequest,
  mapOption,
  type AuditHistoryTarget,
  type AuditListGroup,
} from './auditHelpers';
import { auditKeys, type AuditTab } from './auditQueries';

const t = dictionary.admin.auditTrail;

const TABS: AuditTab[] = ['organization', 'auth'];

type AuditFilters = {
  // ISO strings, like web's Dayjs values.
  from: string | null;
  to: string | null;
  // Sent as `event`.
  action: string | null;
  resource: string | null;
};

const EMPTY_FILTERS: AuditFilters = {
  from: null,
  to: null,
  action: null,
  resource: null,
};

// Web listParams: the page (1-based), the limit, the keyword and the filters that are set.
const listParams = (request: ProsRqPageRequest<AuditFilters>): AuditQueryParams => {
  const params: AuditQueryParams = {
    page: request.page,
    limit: request.limit,
    keyword: request.keyword || undefined,
  };

  if (request.resource) params.resource = request.resource;
  if (request.action) params.event = request.action;

  if (request.from) {
    params.from = dayjs(request.from).toISOString();
  }
  if (request.to) {
    // WEB-QUIRK: the end of the picked day, whatever time was picked (the service then appends
    // " 23:59:59", as web's does).
    params.to = dayjs(request.to).endOf('day').toISOString();
  }

  return params;
};

export default function AuditTrailContent() {
  const { authOrganization } = useAuth();
  const { palette } = useAppTheme();
  const organizationId = authOrganization?.organization.id;

  const [tab, setTab] = useState<AuditTab>('organization');
  const [filters, setFilters] = useState<AuditFilters>(EMPTY_FILTERS);

  // The open entry, with the tab it was opened from (an auth trail entry is read from the core
  // schema), and the record whose history is open.
  const [selectedEntry, setSelectedEntry] = useState<{ id: string; scope: AuditTab } | null>(null);
  const [selectedHistory, setSelectedHistory] = useState<AuditHistoryTarget | null>(null);

  // ---- Queries: the filter options and the list's fetching state ----
  const filterOptionsQuery = useQuery({
    queryKey: auditKeys.filterOptions(organizationId),
    queryFn: auditTrailApi.filterOptions,
  });

  const listKey = auditKeys.list(organizationId, tab);
  const isFetching = useIsFetching({ queryKey: listKey }) > 0;

  const actionOptions = useMemo(
    () => (filterOptionsQuery.data?.events ?? []).map(mapOption).filter((option) => !!option.value),
    [filterOptionsQuery.data]
  );
  const resourceOptions = useMemo(
    () =>
      (filterOptionsQuery.data?.resources ?? []).map(mapOption).filter((option) => !!option.value),
    [filterOptionsQuery.data]
  );

  // ---- The list: one page of rows, grouped by request ----
  const fetchPage = async (request: ProsRqPageRequest<AuditFilters>) => {
    const params = listParams(request);
    const payload =
      tab === 'auth' ? await auditTrailApi.authTrail(params) : await auditTrailApi.list(params);

    const rows = getRows(payload);
    const total = getTotal(payload, rows.length);

    return {
      data: groupByRequest(rows).map((group): AuditListGroup => ({
        ...group,
        key: `${request.page}:${group.requestId}`,
      })),
      current_page: request.page,
      last_page: Math.max(1, Math.ceil(total / request.limit)),
    };
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <View style={styles.top}>
        <View style={styles.heading}>
          <Text variant="headlineSmall" style={[styles.title, { color: palette.textPrimary }]}>
            {t.title}
          </Text>
          {isFetching ? <ActivityIndicator size={20} /> : null}
        </View>

        <View style={styles.tabs} accessibilityRole="tablist">
          {TABS.map((value) => {
            const selected = value === tab;
            return (
              <Chip
                key={value}
                selected={selected}
                showSelectedCheck={false}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => setTab(value)}
                style={[styles.tab, selected ? { backgroundColor: palette.primary } : null]}
                textStyle={selected ? { color: palette.primaryContrast } : null}
              >
                {t.tabs[value]}
              </Chip>
            );
          })}
        </View>
      </View>

      <ProsRqList<AuditListGroup, AuditFilters>
        title=""
        queryKey={listKey}
        fetchPage={fetchPage}
        filters={filters}
        emptyFilters={EMPTY_FILTERS}
        onFiltersChange={setFilters}
        searchPlaceholder={t.filters.keyword}
        emptyMessage={t.list.empty}
        pageSize={20}
        filterContent={(draft, setDraft) => (
          <>
            <DateTimeInput
              label={t.filters.from}
              value={draft.from}
              clearLabel={t.filters.clearDate}
              onChange={(from) => setDraft({ ...draft, from })}
            />
            <DateTimeInput
              label={t.filters.to}
              value={draft.to}
              clearLabel={t.filters.clearDate}
              onChange={(to) => setDraft({ ...draft, to })}
            />
            <ClearableSelect
              label={t.filters.action}
              options={actionOptions}
              value={draft.action ?? ''}
              onChange={(option) => setDraft({ ...draft, action: option?.value ?? null })}
            />
            <ClearableSelect
              label={t.filters.resource}
              options={resourceOptions}
              value={draft.resource ?? ''}
              onChange={(option) => setDraft({ ...draft, resource: option?.value ?? null })}
            />
          </>
        )}
        renderItem={(group) => (
          <AuditActionGroupCard
            group={group}
            onViewEntry={(id) => setSelectedEntry({ id, scope: tab })}
            onViewHistory={setSelectedHistory}
          />
        )}
        keyExtractor={(group) => group.key}
      />

      {selectedEntry ? (
        <AuditEntryDialog
          id={selectedEntry.id}
          scope={selectedEntry.scope}
          onClose={() => setSelectedEntry(null)}
        />
      ) : null}

      {selectedHistory ? (
        <AuditHistoryDialog target={selectedHistory} onClose={() => setSelectedHistory(null)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  // ProsRqList pads its own content by 16 at the sides; the title and tabs match it.
  top: { paddingHorizontal: 16, paddingTop: 12, gap: 12 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontFamily: fonts.bold, flexShrink: 1 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tab: { minHeight: 44, justifyContent: 'center' },
});
