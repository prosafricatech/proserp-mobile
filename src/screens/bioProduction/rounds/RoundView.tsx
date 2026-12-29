// Port of live-repo bioProduction/rounds/RoundView.tsx: a saved daily record, read-only, with its
// header facts, each line and the total, laid out as the form it was entered in. Web's
// FileExportGrid becomes two app bar buttons: Excel (built on the device, roundExport.ts →
// lib/excel/exporters/bioRound.ts) and PDF, which opens the record as a document
// (RoundPdfDocument → roundHtml.ts in DocumentViewer, where it can be shared as a PDF).
// Web parents wrap it in a Dialog; mobile renders its own full-screen dialog, so a parent renders
// `{recordId != null && <RoundView recordId={recordId} onClose={...} />}`. Used by the daily
// records list, the batch page and the dashboard's recent activity.

import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Appbar, Chip, Text } from 'react-native-paper';
import { roundsApi } from '../../../api/modules/bioProduction/rounds/services';
import type { RoundLine, RoundRecord } from '../../../api/modules/bioProduction/types';
import { useAuth } from '../../../auth/AuthProvider';
import FullScreenDialog from '../../../components/common/FullScreenDialog';
import { EmptyState, ErrorState } from '../../../components/common/ScreenState';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { dictionary, format } from '../../../i18n';
import { shareExcel } from '../../../lib/files/share';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { bioKeys } from '../bioQueries';
import { statusColor } from '../measurementParameters/rangeText';
import { isUnavailableOffline } from '../shared/bioReferenceQueries';
import { stamp } from '../shared/dateTime';
import { useBioAccess } from '../shared/useBioAccess';
import WeightCheckHint from '../shared/WeightCheckHint';
import { fromGrams, normalizeUnit } from '../shared/weightUnit';
import LineList, { type LineColumn } from './LineList';
import { money, num } from './roundFormat';
import { roundHtml } from './roundHtml';
import { recordFileName } from './roundTable';

const text = dictionary.bioProduction.rounds;
const inputTypes = dictionary.bioProduction.batches.inputTypes;
const readings = dictionary.bioProduction.measurementParameters.status;
const documents = dictionary.processApproval.form.documents;

export type RoundViewProps = {
  recordId: number;
  onClose: () => void;
};

/** The total under the lines, as web writes it for each kind of record. */
const totalLine = (record: RoundRecord, finance: boolean) => {
  if (record.kind === 'activity') return format(text.activity.total, { count: record.lines_count });
  if (record.kind === 'measurement') {
    const units = new Set((record.lines ?? []).map((line) => line.unit?.id)).size;
    return format(text.messages.readingsSummary, { readings: record.lines_count, units });
  }
  const symbol = record.measurement_unit?.symbol;
  const quantity = `${
    record.kind === 'cost' ? money(record.total_quantity) : num(record.total_quantity, 5)
  }${symbol ? ` ${symbol}` : ''}`;
  const template =
    record.kind === 'weighing' || (record.kind === 'cost' && !finance)
      ? text.messages.total
      : text.messages.totalQuantity;

  return format(template, { count: record.lines_count, quantity });
};

export default function RoundView({ recordId, onClose }: RoundViewProps) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const { finance } = useBioAccess();
  const [showPdf, setShowPdf] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');

  const recordQuery = useQuery({
    queryKey: bioKeys.rounds.detail(organizationId, recordId),
    queryFn: () => roundsApi.get(recordId),
    enabled: organizationId != null,
  });
  const record = recordQuery.data;
  const unavailable = isUnavailableOffline(recordQuery);

  // Web builds the workbook in the browser; here it is built on the device and shared.
  const buildExcel = async () => {
    const { exportBioRoundExcel } = await import('../../../lib/excel/exporters/bioRound');
    return exportBioRoundExcel({ record: record!, text, inputTypes, readings });
  };
  const exportExcel = async () => {
    if (!record) return;
    setExporting(true);
    try {
      await shareExcel(await buildExcel(), `${recordFileName(record)}.xlsx`);
    } catch {
      setNotice(documents.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  const body = () => {
    if (unavailable) return <EmptyState message={dictionary.offline.notAvailableOffline} />;
    if (!record) {
      return recordQuery.isError ? (
        <ErrorState error={recordQuery.error} onRetry={() => recordQuery.refetch()} />
      ) : null;
    }

    const facts = (
      [
        [text.labels.farm, record.farm?.name],
        [text.labels.dateTime, stamp(record.record_date)],
        [text.labels.type, record.input_type ? inputTypes[record.input_type] : undefined],
        [text.labels.reason, record.reason],
        [text.labels.store, record.store?.name],
        [text.labels.product, record.product?.name],
        [text.labels.unit, record.measurement_unit?.symbol ?? record.measurement_unit?.name],
        [text.labels.causeAll, record.cause],
        [text.labels.ledger, record.ledger?.name],
        [text.labels.rate, finance && record.rate != null ? money(record.rate) : undefined],
        [text.labels.payment, record.payment?.voucherNo],
        [text.labels.creator, record.creator?.name],
      ] as [string, string | null | undefined][]
    ).filter((fact): fact is [string, string] => !!fact[1]);

    return (
      <>
        <View style={styles.facts}>
          {facts.map(([label, value]) => (
            <View key={label} style={styles.fact}>
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {label}
              </Text>
              <Text style={{ color: palette.textPrimary }}>{value}</Text>
            </View>
          ))}
        </View>

        <LineList<RoundLine>
          columns={viewColumns(record, finance, palette)}
          rows={record.lines ?? []}
          rowKey={(_, index) => index}
        />

        <Text variant="titleMedium" style={[styles.total, { color: palette.textPrimary }]}>
          {totalLine(record, finance)}
        </Text>
      </>
    );
  };

  return (
    <>
      <FullScreenDialog
        title={
          record
            ? format(text.messages.viewTitle, { recordNo: record.recordNo })
            : text.messages.view
        }
        closeLabel={dictionary.tooltips.close}
        onDismiss={onClose}
        loading={recordQuery.isPending && !unavailable}
        notice={notice}
        onNoticeDismiss={() => setNotice('')}
        actions={
          record ? (
            <>
              <Appbar.Action
                icon="microsoft-excel"
                accessibilityLabel={text.messages.exportExcel}
                disabled={exporting}
                onPress={() => void exportExcel()}
              />
              <Appbar.Action
                icon="file-pdf-box"
                accessibilityLabel={text.messages.exportPdf}
                onPress={() => setShowPdf(true)}
              />
            </>
          ) : undefined
        }
      >
        {body()}
      </FullScreenDialog>

      {showPdf && record ? (
        <DocumentViewer
          title={record.recordNo}
          fileName={recordFileName(record)}
          html={
            authOrganization
              ? roundHtml({
                  record,
                  text,
                  inputTypes,
                  readings,
                  organization: authOrganization.organization,
                  userName: authUser?.user?.name,
                  total: totalLine(record, finance),
                })
              : null
          }
          excel={buildExcel}
          onDismiss={() => setShowPdf(false)}
        />
      ) : null}
    </>
  );
}

/** Web's columns: unit, batch and stage, then what each kind of record holds. */
function viewColumns(
  record: RoundRecord,
  finance: boolean,
  palette: ReturnType<typeof useAppTheme>['palette']
): LineColumn<RoundLine>[] {
  if (record.kind === 'measurement') {
    return [
      {
        key: 'unit',
        label: text.labels.productionUnit,
        xs: 12,
        render: (line) => line.unit?.name,
      },
      {
        key: 'parameter',
        label: text.labels.parameter,
        xs: 6,
        render: (line) => line.parameter?.name,
      },
      {
        key: 'value',
        label: text.labels.value,
        xs: 6,
        render: (line) =>
          `${num(line.value, line.parameter?.decimals ?? 2)} ${line.parameter?.unit_label ?? ''}`,
      },
      {
        key: 'reading',
        label: text.labels.reading,
        xs: 12,
        render: (line) => {
          const color = palette[statusColor(line.status ?? 'ok')];
          return (
            <Chip
              compact
              mode="outlined"
              style={[styles.chip, { borderColor: color }]}
              textStyle={{ color }}
            >
              {readings[line.status ?? 'ok']}
            </Chip>
          );
        },
      },
    ];
  }

  const lead: LineColumn<RoundLine>[] = [
    { key: 'unit', label: text.labels.productionUnit, xs: 12, render: (line) => line.unit?.name },
    { key: 'batch', label: text.labels.batch, xs: 6, render: (line) => line.batchNo },
    {
      key: 'stage',
      label: text.labels.stage,
      xs: 6,
      muted: true,
      render: (line) => line.stage?.name,
    },
  ];
  const cost: LineColumn<RoundLine> = {
    key: 'cost',
    label: text.labels.cost,
    xs: 6,
    render: (line) => money(line.cost),
  };
  const symbol = record.measurement_unit?.symbol ?? '';

  const tail: Record<Exclude<RoundRecord['kind'], 'measurement'>, LineColumn<RoundLine>[]> = {
    feeding: [
      {
        key: 'quantity',
        label: text.labels.quantity,
        xs: 6,
        render: (line) => `${num(line.quantity, 5)} ${symbol}`,
      },
      ...(finance ? [cost] : []),
    ],
    harvest: [
      {
        key: 'harvested',
        label: text.labels.harvested,
        xs: 6,
        render: (line) => num(line.quantity, 0),
      },
      {
        key: 'received',
        label: text.labels.received,
        xs: 6,
        render: (line) => num(line.product_quantity, 5),
      },
    ],
    produce: [
      {
        key: 'collected',
        label: text.labels.collected,
        xs: 6,
        render: (line) => num(line.quantity, 5),
      },
      ...(finance ? [cost] : []),
    ],
    cost: [
      {
        key: 'quantity',
        label: text.labels.quantity,
        xs: 6,
        render: (line) =>
          finance ? `${num(line.quantity, 5)} × ${money(line.rate)}` : num(line.quantity, 5),
      },
      ...(finance
        ? [
            {
              key: 'amount',
              label: text.labels.amount,
              xs: 6 as const,
              render: (line: RoundLine) => money(line.amount),
            },
          ]
        : []),
    ],
    mortality: [
      { key: 'died', label: text.labels.died, xs: 6, render: (line) => num(line.quantity, 0) },
      { key: 'cause', label: text.labels.cause, xs: 12, render: (line) => line.cause },
    ],
    activity: [
      { key: 'activity', label: text.activity.activity, xs: 12, render: (line) => line.activity },
      {
        key: 'remarks',
        label: text.activity.remarks,
        xs: 12,
        muted: true,
        render: (line) => line.remarks,
      },
    ],
    weighing: [
      {
        key: 'sampleSize',
        label: text.labels.sampleSize,
        xs: 6,
        render: (line) => num(line.sample_size, 0),
      },
      {
        key: 'averageWeight',
        label: text.labels.averageWeight,
        xs: 6,
        render: (line) => (
          <View style={styles.weight}>
            <Text style={{ color: palette.textPrimary }}>
              {[
                num(fromGrams(Number(line.average_weight_g), line.weight_unit), 4),
                normalizeUnit(line.weight_unit),
              ].join(' ')}
            </Text>
            {line.batch_open && line.sample_id ? (
              <WeightCheckHint
                lazy
                batchId={line.batch_id}
                animalsLabel={line.count_label}
                weightUnit={line.weight_unit}
                weight={Number(line.average_weight_g)}
                date={String(line.sample_date)}
                sampleSize={line.sample_size}
                sampleId={line.sample_id}
                warnings={line.warnings}
              />
            ) : null}
          </View>
        ),
      },
    ],
  };

  return [...lead, ...tail[record.kind]];
}

const styles = StyleSheet.create({
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  fact: { width: '50%', paddingRight: 8 },
  total: { textAlign: 'right', fontFamily: fonts.semiBold },
  chip: { alignSelf: 'flex-start', backgroundColor: 'transparent' },
  weight: { flexDirection: 'row', alignItems: 'center' },
});
