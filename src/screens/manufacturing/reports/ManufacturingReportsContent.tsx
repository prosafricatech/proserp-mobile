// Port of live-repo production/reports/ProductionReports.tsx: the production reports hub. The
// filters (From, To, Work Center, and the Finished Product while the Output Report tab is open)
// and one Generate that asks the server for the output report and the cost report together,
// every time it is pressed, as web does. While either loads, web's skeleton stands in for the
// tabs; then the Output Report and Cost Report tabs show the last reports generated.
//
// - The only work center of the user is picked for them (web: an effect on the work centers); it
//   can be cleared, as on web.
// - Web also keeps a cost center (and imports CostCenterSelector) but never renders the picker,
//   so it never sends cost_center_id; mobile has no cost center filter either.
// - The product stays chosen when the Cost Report tab hides its picker, and Generate still sends
//   it to the output report, as on web.
// - Web works out a "reconciliation" (output value less net production cost) after Generate but
//   never shows it; mobile leaves it out.
//
// Manufacturing is online only: the reports and the pickers' lists wait for the network, and
// say so instead of waiting when there is nothing to show.

import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SegmentedButtons, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { productionReportsApi } from '../../../api/modules/manufacturing/reports/services';
import type {
  MfgProduct,
  ProductionCostReportParams,
  ProductionOutputReportParams,
  WorkCenter,
} from '../../../api/modules/manufacturing/types';
import { useAuth } from '../../../auth/AuthProvider';
import InlineAlert from '../../../components/common/InlineAlert';
import ReportActions from '../../../components/common/ReportActions';
import DateTimeInput from '../../../components/form/DateTimeInput';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import ClearableSelect from '../../procurement/reports/shared/ClearableSelect';
import { useProductOptions } from '../../procurement/shared/useProcurementOptions';
import { mfgKeys } from '../manufacturingQueries';
import { isUnavailableOffline, useUserWorkCenters } from '../shared/manufacturingReferenceQueries';
import CostReport from './CostReport';
import OutputReport from './OutputReport';
import { reportColors } from './productionReportFormat';

const t = dictionary.manufacturing.reports;

const NO_WORK_CENTERS: WorkCenter[] = [];
const NO_PRODUCTS: MfgProduct[] = [];

type Tab = 'output' | 'cost';

/** The queries of the last Generate. */
type Generated = { output: ProductionOutputReportParams; cost: ProductionCostReportParams };

export default function ManufacturingReportsContent() {
  const { palette, isDark } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;
  const colors = reportColors(organization, isDark);

  // ===== Pickers' lists =====
  const workCentersQuery = useUserWorkCenters();
  const workCenters = workCentersQuery.data ?? NO_WORK_CENTERS;
  const productsQuery = useProductOptions();
  const products = productsQuery.data ?? NO_PRODUCTS;

  // ===== Filters =====
  const [tab, setTab] = useState<Tab>('output');
  const [from, setFrom] = useState<string | null>(() => dayjs().startOf('month').toISOString());
  const [to, setTo] = useState<string | null>(() => dayjs().endOf('day').toISOString());
  const [workCenterId, setWorkCenterId] = useState<number | null>(null);
  const [productId, setProductId] = useState<number | null>(null);
  const [filterError, setFilterError] = useState('');
  const [generated, setGenerated] = useState<Generated | null>(null);

  // The only work center is picked for the user (web: an effect on the list). Adjusted while
  // rendering, once per list.
  const [seenWorkCenters, setSeenWorkCenters] = useState<WorkCenter[] | undefined>(undefined);
  if (workCentersQuery.data !== seenWorkCenters) {
    setSeenWorkCenters(workCentersQuery.data);
    if (workCentersQuery.data?.length === 1) setWorkCenterId(workCentersQuery.data[0].id);
  }

  // ===== Reports =====
  // Read fresh: web asks the server on every Generate and keeps the answer until the next one,
  // so a cached copy is never shown without asking again, and nothing refetches on its own.
  const outputQuery = useQuery({
    queryKey: mfgKeys.reports.output(organizationId, generated?.output),
    queryFn: () => productionReportsApi.outputReport(generated!.output),
    enabled: organizationId != null && generated != null,
    staleTime: 0,
    refetchOnReconnect: false,
  });
  const costQuery = useQuery({
    queryKey: mfgKeys.reports.cost(organizationId, generated?.cost),
    queryFn: () => productionReportsApi.costReport(generated!.cost),
    enabled: organizationId != null && generated != null,
    staleTime: 0,
    refetchOnReconnect: false,
  });

  const loading = outputQuery.isFetching || costQuery.isFetching;
  const offline =
    isUnavailableOffline(workCentersQuery) ||
    isUnavailableOffline(productsQuery) ||
    isUnavailableOffline(outputQuery) ||
    isUnavailableOffline(costQuery);

  // ===== Generate =====
  const generate = () => {
    if (!from || !to) {
      setFilterError(t.datesRequired);
      return;
    }
    setFilterError('');

    const shared: ProductionCostReportParams = {
      from: dayjs(from).toISOString(),
      to: dayjs(to).toISOString(),
      ...(workCenterId ? { work_center_id: workCenterId } : {}),
    };
    const next: Generated = {
      output: { ...shared, ...(productId ? { product_id: productId } : {}) },
      cost: shared,
    };

    // The same filters keep the same queries: ask again, as web does on every press.
    if (generated && JSON.stringify(generated) === JSON.stringify(next)) {
      void outputQuery.refetch();
      void costQuery.refetch();
    } else {
      setGenerated(next);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text variant="headlineSmall" style={[styles.title, { color: palette.textPrimary }]}>
          {t.title}
        </Text>

        {/* ===== Filters ===== */}
        <View style={[styles.card, { backgroundColor: palette.paper }]}>
          <DateTimeInput label={t.from} value={from} onChange={setFrom} />
          <DateTimeInput label={t.to} value={to} onChange={setTo} />
          {workCentersQuery.isLoading ? (
            <ActivityIndicator />
          ) : (
            <ClearableSelect
              label={t.workCenter}
              options={workCenters.map((workCenter) => ({
                value: String(workCenter.id),
                label: workCenter.name,
              }))}
              value={workCenterId === null ? '' : String(workCenterId)}
              onChange={(option) => setWorkCenterId(option ? Number(option.value) : null)}
            />
          )}
          {tab === 'output' ? (
            <ClearableSelect
              label={t.finishedProduct}
              options={products.map((product) => ({
                value: String(product.id),
                label: product.name,
              }))}
              value={productId === null ? '' : String(productId)}
              onChange={(option) => setProductId(option ? Number(option.value) : null)}
            />
          ) : null}
          <ReportActions actionLabel={t.generateReport} loading={loading} onAction={generate} />
          {filterError ? <InlineAlert severity="warning">{filterError}</InlineAlert> : null}
        </View>

        {offline ? (
          <InlineAlert severity="info">{dictionary.offline.notAvailableOffline}</InlineAlert>
        ) : null}

        {/* ===== Reports ===== */}
        {loading ? (
          <ReportSkeleton label={tab === 'output' ? t.loadingOutputReport : t.loadingCostReport} />
        ) : (
          <>
            <SegmentedButtons
              value={tab}
              onValueChange={(value) => setTab(value as Tab)}
              buttons={[
                { value: 'output', label: t.outputReport },
                { value: 'cost', label: t.costReport },
              ]}
            />
            {tab === 'output' ? (
              <OutputReport
                report={outputQuery.data ?? null}
                error={
                  outputQuery.isError ? getErrorMessage(outputQuery.error, t.outputLoadFailed) : ''
                }
                colors={colors}
              />
            ) : (
              <CostReport
                report={costQuery.data ?? null}
                error={costQuery.isError ? getErrorMessage(costQuery.error, t.costLoadFailed) : ''}
                colors={colors}
              />
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

/** Web's skeleton while the reports load: a short line, then two blocks. */
function ReportSkeleton({ label }: { label: string }) {
  const { palette } = useAppTheme();
  const block = { backgroundColor: palette.divider };

  return (
    <View
      style={styles.skeleton}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
    >
      <View style={[styles.skeletonLine, block]} />
      <View style={[styles.skeletonBlock, block]} />
      <View style={[styles.skeletonRow, block]} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12 },
  title: { fontFamily: fonts.bold },
  card: { borderRadius: 12, padding: 12, gap: 10 },
  skeleton: { gap: 6, paddingVertical: 8 },
  skeletonLine: { alignSelf: 'flex-end', width: 180, height: 24, borderRadius: 4 },
  skeletonBlock: { height: 48, borderRadius: 4 },
  skeletonRow: { height: 32, borderRadius: 4 },
});
