// Port of live-repo bioProduction/reports/ReportViewer.tsx: one report's filters, its rows
// (ReportCards), the Excel file the backend builds and the PDF (bioReportHtml in DocumentViewer).
// Every report answers the same shape (columns, rows, totals), so one viewer serves all six.
// The report shows as soon as the first farm is known, then again whenever Show report is pressed.
// Online only: offline with nothing loaded, it says so instead of waiting.

import { useQuery } from '@tanstack/react-query';
import dayjs, { type Dayjs } from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, ProgressBar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { bioReportsApi } from '../../../api/modules/bioProduction/reports/services';
import type {
  ReportColumn,
  ReportDefinition,
  ReportFilters,
} from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { dictionary } from '../../../i18n';
import { shareExcel } from '../../../lib/files/share';
import { navigationRef } from '../../../navigation/navigationRef';
import { useAppTheme } from '../../../theme/ThemeProvider';
import InlineAlert from '../../../components/common/InlineAlert';
import ReportActions from '../../../components/common/ReportActions';
import { bioKeys } from '../bioQueries';
import BioSelect from '../shared/BioSelect';
import {
  isUnavailableOffline,
  useBioFarmOptions,
  useBioSpeciesTemplateOptions,
} from '../shared/bioReferenceQueries';
import InfoHint from '../shared/InfoHint';
import { unitGroupOptions, useUnitGroups } from '../shared/useUnitGroups';
import { bioReportHtml, reportPrintSize } from './bioReportHtml';
import ReportCards from './ReportCards';

const dict = dictionary.bioProduction.reports;

const STAMP = 'YYYY-MM-DD HH:mm:ss';

const PRESETS = ['last7', 'last30', 'thisMonth', 'lastMonth', 'thisYear'] as const;
type Preset = (typeof PRESETS)[number];

const presetRange = (preset: Preset) => {
  const now = dayjs();
  switch (preset) {
    case 'last7':
      return { from: now.subtract(7, 'day').startOf('day'), to: now };
    case 'last30':
      return { from: now.subtract(30, 'day').startOf('day'), to: now };
    case 'thisMonth':
      return { from: now.startOf('month'), to: now };
    case 'lastMonth':
      return {
        from: now.subtract(1, 'month').startOf('month'),
        to: now.subtract(1, 'month').endOf('month'),
      };
    default:
      return { from: now.startOf('year'), to: now };
  }
};

type Props = { definition: ReportDefinition; onClose: () => void };

export default function ReportViewer({ definition, onClose }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const card = dict.cards[definition.id];

  // ===== Filters =====
  const [farmId, setFarmId] = useState<string | number>('');
  const [from, setFrom] = useState<Dayjs>(() => presetRange('last30').from);
  const [to, setTo] = useState<Dayjs>(() => presetRange('last30').to);
  const [groupId, setGroupId] = useState<string | number>('');
  const [speciesId, setSpeciesId] = useState<string | number>('');
  const [status, setStatus] = useState<string | number>('');
  const [days, setDays] = useState('30');
  const [groupBy, setGroupBy] = useState<string>(definition.groupBy?.[0] ?? '');
  // The filters the shown report was run with.
  const [applied, setApplied] = useState<ReportFilters | null>(null);

  // The PDF as it was when opened (web shows it in place of the rows; mobile opens it above).
  const [pdf, setPdf] = useState<{
    html: string;
    printSize: { width: number; height: number };
  } | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [notice, setNotice] = useState('');

  // ===== Filter choices =====
  const farmsQuery = useBioFarmOptions();
  const farms = farmsQuery.data;
  const { data: groups } = useUnitGroups(Number(farmId) || null);
  const { data: species } = useBioSpeciesTemplateOptions({
    enabled: definition.filters.includes('species'),
  });

  const filters = (): ReportFilters => ({
    farm_id: farmId,
    from: from.format(STAMP),
    to: to.endOf('day').format(STAMP),
    group_id: groupId || undefined,
    species_template_id: speciesId || undefined,
    status: (status as string) || undefined,
    group_by: groupBy || undefined,
    days: definition.period ? days : undefined,
  });

  // Show the report as soon as the farm is known (web: an effect on the farm list). Adjusted
  // while rendering: it runs once, as `applied` is set from then on.
  if (!applied && farms && farms.length > 0) {
    const first = farms[0].id;
    setFarmId(first);
    setApplied({ ...filters(), farm_id: first });
  }

  const run = () => {
    setPdf(null);
    setApplied(filters());
  };

  // ===== The report =====
  const reportQuery = useQuery({
    queryKey: bioKeys.reports.report(organizationId, definition.id, applied ?? undefined),
    queryFn: () => bioReportsApi.get(definition.id, applied ?? {}),
    enabled: organizationId != null && !!applied?.farm_id,
  });
  const table = reportQuery.data;
  const hasRows = !!table && table.rows.length > 0;
  const offline = isUnavailableOffline(farmsQuery) || isUnavailableOffline(reportQuery);

  // Mobile: the label column is named after the grouping the shown report was run with; web
  // names it after the Group by field, even before the report is run again.
  const labelOf = (column: ReportColumn) => {
    const by = applied?.group_by;
    if (column.key === 'label' && by) {
      return dict.groupBy[by as keyof typeof dict.groupBy] ?? column.label;
    }

    return (dict.columns as Record<string, string>)[column.key] ?? column.label;
  };

  // A batch named in a row opens its page. The viewer is in a portal, above every screen, so it
  // closes first and navigates through navigationRef.
  const linkOf = (row: Record<string, any>, column: ReportColumn) =>
    row.batch_id && (column.key === 'batch' || column.key === 'label')
      ? Number(row.batch_id)
      : null;
  const openBatch = (batchId: number) => {
    if (!navigationRef.isReady()) return;
    onClose();
    navigationRef.navigate('App', { screen: 'BioBatchDetail', params: { id: batchId } });
  };

  // ===== Excel (built by the backend) and PDF =====
  const downloadExcel = async () => {
    setDownloading(true);
    try {
      const buffer = await bioReportsApi.excel(definition.id, applied ?? filters());
      await shareExcel(buffer, `${card.title} ${dayjs().format('DD MMM YYYY HH:mm')}.xlsx`);
    } catch {
      setNotice(dict.excelError);
    } finally {
      setDownloading(false);
    }
  };

  // The filters as printed in the PDF header: [label, value].
  const filterLines = (): [string, string][] => {
    if (!applied) return [];
    const farmName = farms?.find((farm) => farm.id === Number(applied.farm_id))?.name ?? '';
    const lines: [string, string][] = [[dict.filters.farm, farmName]];
    if (applied.days) {
      lines.push([dict.filters.period, dict.periods[applied.days as keyof typeof dict.periods]]);
    } else {
      lines.push(
        [dict.filters.from, dayjs(applied.from).format('DD MMM YYYY')],
        [dict.filters.to, dayjs(applied.to).format('DD MMM YYYY')]
      );
    }
    if (applied.group_id) {
      const group = groups?.find((item) => item.id === Number(applied.group_id));
      lines.push([dict.filters.group, group?.path ?? '']);
    }
    if (applied.status) {
      lines.push([dict.filters.status, dict.status[applied.status as 'open' | 'closed']]);
    }
    if (applied.group_by) {
      lines.push([
        dict.filters.groupBy,
        dict.groupBy[applied.group_by as keyof typeof dict.groupBy],
      ]);
    }

    return lines;
  };
  const notes = (dict.notes as Record<string, string[]>)[definition.id] ?? [];

  const openPdf = () => {
    if (!table || !organization) return;
    setPdf({
      html: bioReportHtml({
        table,
        title: card.title,
        filterLines: filterLines(),
        labelOf,
        notes,
        organization,
        userName: authUser?.user?.name ?? '',
        dict: {
          printedBy: dict.printedBy,
          printedOn: dict.printedOn,
          total: dict.total,
          summary: dict.summary,
          preparedBy: dict.preparedBy,
          verifiedBy: dict.verifiedBy,
          approvedBy: dict.approvedBy,
          signature: dict.signature,
        },
      }),
      printSize: reportPrintSize(table),
    });
  };

  return (
    <>
      <FullScreenDialog
        title={card.title}
        closeLabel={dictionary.tooltips.close}
        onDismiss={onClose}
        actions={<InfoHint text={card.description} />}
        notice={notice}
        onNoticeDismiss={() => setNotice('')}
      >
        <View style={styles.filters}>
          <BioSelect
            required
            label={dict.filters.farm}
            loading={farmsQuery.isLoading}
            options={(farms ?? []).map((farm) => ({ value: farm.id, label: farm.name }))}
            value={farmId}
            onChange={(value) => {
              setFarmId(value);
              setGroupId('');
            }}
          />
          {definition.period ? (
            <BioSelect
              required
              label={dict.filters.period}
              options={Object.entries(dict.periods).map(([value, label]) => ({ value, label }))}
              value={days}
              onChange={(value) => setDays(String(value))}
            />
          ) : (
            <View style={styles.dates}>
              <View style={styles.date}>
                <DateTimeInput
                  label={dict.filters.from}
                  withTime={false}
                  value={from.toISOString()}
                  onChange={(value) => value && setFrom(dayjs(value))}
                />
              </View>
              <View style={styles.date}>
                <DateTimeInput
                  label={dict.filters.to}
                  withTime={false}
                  value={to.toISOString()}
                  onChange={(value) => value && setTo(dayjs(value))}
                />
              </View>
            </View>
          )}
          {definition.filters.includes('group') ? (
            <BioSelect
              label={dict.filters.group}
              disabled={!farmId}
              options={unitGroupOptions(groups)}
              value={groupId}
              onChange={setGroupId}
            />
          ) : null}
          {definition.filters.includes('species') ? (
            <BioSelect
              label={dict.filters.species}
              options={(species ?? []).map((item) => ({ value: item.id, label: item.name }))}
              value={speciesId}
              onChange={setSpeciesId}
            />
          ) : null}
          {definition.filters.includes('status') ? (
            <BioSelect
              label={dict.filters.status}
              options={[
                { value: 'open', label: dict.status.open },
                { value: 'closed', label: dict.status.closed },
              ]}
              value={status}
              onChange={setStatus}
            />
          ) : null}
          {definition.groupBy ? (
            <BioSelect
              required
              label={dict.filters.groupBy}
              options={definition.groupBy.map((by) => ({
                value: by,
                label: dict.groupBy[by as keyof typeof dict.groupBy],
              }))}
              value={groupBy}
              onChange={(value) => setGroupBy(String(value))}
            />
          ) : null}

          {definition.period ? null : (
            <View style={styles.presets}>
              {PRESETS.map((preset) => (
                <Chip
                  key={preset}
                  compact
                  mode="outlined"
                  hitSlop={6}
                  onPress={() => {
                    const range = presetRange(preset);
                    setFrom(range.from);
                    setTo(range.to);
                  }}
                >
                  {dict.presets[preset]}
                </Chip>
              ))}
            </View>
          )}
          <ReportActions
            actionLabel={dict.run}
            loading={reportQuery.isFetching}
            onAction={run}
            onExcel={hasRows ? () => void downloadExcel() : undefined}
            exportingExcel={downloading}
            onPdf={hasRows ? openPdf : undefined}
          />
        </View>

        <View style={styles.results}>
          {reportQuery.isFetching ? <ProgressBar indeterminate /> : null}
          {offline ? (
            <InlineAlert severity="info">{dictionary.offline.notAvailableOffline}</InlineAlert>
          ) : null}
          {farmsQuery.isError ? (
            <InlineAlert severity="error">{getErrorMessage(farmsQuery.error)}</InlineAlert>
          ) : null}
          {reportQuery.isError ? (
            <InlineAlert severity="error">{getErrorMessage(reportQuery.error)}</InlineAlert>
          ) : null}
          {table && !reportQuery.isFetching ? (
            <>
              <ReportCards
                table={table}
                labelOf={labelOf}
                totalLabel={dict.total}
                emptyText={dict.noData}
                linkOf={linkOf}
                onLink={openBatch}
              />
              {notes.map((note) => (
                <Text
                  key={note}
                  variant="bodySmall"
                  style={[styles.note, { color: palette.textSecondary }]}
                >
                  {note}
                </Text>
              ))}
            </>
          ) : null}
        </View>
      </FullScreenDialog>

      {pdf && hasRows && !reportQuery.isFetching ? (
        <DocumentViewer
          title={card.title}
          fileName={`${card.title} ${dayjs().format('DD MMM YYYY')}`}
          html={pdf.html}
          onDismiss={() => setPdf(null)}
          printSize={pdf.printSize}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  filters: { gap: 10 },
  dates: { flexDirection: 'row', gap: 10 },
  date: { flex: 1 },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  results: { gap: 10 },
  note: { marginTop: 2 },
});
