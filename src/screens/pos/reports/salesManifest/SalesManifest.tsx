import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Checkbox, Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import type { Counter, UserOutlet } from '../../../../api/modules/pos/counter/types';
import { posReportsApi } from '../../../../api/modules/pos/reports/services';
import type { SalesManifestParams } from '../../../../api/modules/pos/reports/types';
import { useAuth } from '../../../../auth/AuthProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { OutletSelector } from '../../outlet/OutletSelector';
import MultiSelect from '../../../../components/form/MultiSelect';
import { LANDSCAPE_PRINT_SIZE } from '../shared/posReportHtml';
import ReportActions from '../../../../components/common/ReportActions';
import ReportModal from '../shared/ReportModal';
import ReportNotice from '../shared/ReportNotice';
import {
  useOrganizationUserOptions,
  useSalesPeople,
  useStakeholderOptions,
} from '../shared/reportOptions';
import { salesManifestHtml } from './salesManifestHtml';
import SalesManifestOnScreen from './SalesManifestOnScreen';

const form = dictionary.pos.forms.reports.salesManifest;
const t = dictionary.pos.reports.salesManifest;
const common = dictionary.posExtra.reports.common;

type Id = number | string;

// Port of live-repo pos/reports/salesManifest/SalesManifest.tsx: every sale of a period with its
// lines, the summary and (optionally) where the collected cash went.
export default function SalesManifest({ onClose }: { onClose: () => void }) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const isVatRegistered = !!organization?.settings?.vat_registered;
  const financePersonnel = checkOrganizationPermission([PERMISSIONS.ACCOUNTS_REPORTS]);

  const salesPeople = useSalesPeople();
  const stakeholders = useStakeholderOptions();
  const users = useOrganizationUserOptions();

  // ===== Filters (web useForm values and local state) =====
  const [from, setFrom] = useState(() => dayjs().startOf('day').toISOString());
  const [to, setTo] = useState(() => dayjs().endOf('day').toISOString());
  const [salesOutletId, setSalesOutletId] = useState<Id | null | undefined>(undefined);
  const [counters, setCounters] = useState<Counter[]>([]);
  // WEB-QUIRK: picked counters are kept when the outlet changes, and still sent with the next
  // filter even when the counter field is hidden for "All Outlets".
  const [counterIds, setCounterIds] = useState<Id[] | undefined>(undefined);
  const [stakeholderIds, setStakeholderIds] = useState<number[] | undefined>(undefined);
  const [userIds, setUserIds] = useState<number[] | undefined>(undefined);
  const [salesPersonNames, setSalesPersonNames] = useState<string[] | undefined>(undefined);
  const [separateVAT, setSeparateVAT] = useState(false);
  const [withCashDistribution, setWithCashDistribution] = useState(false);

  const userNames = useMemo(
    () =>
      userIds?.map(
        (id) => users.options.find((option) => option.value === id)?.label ?? String(id)
      ),
    [userIds, users.options]
  );

  // ===== Report query =====
  const [applied, setApplied] = useState<SalesManifestParams | null>(null);
  // Web updatedUsers: the "Recorded By" names when Filter was pressed, printed on the PDF.
  const [updatedUsers, setUpdatedUsers] = useState<string[]>([]);
  const reportQuery = useQuery({
    queryKey: ['pos', organization?.id, 'salesManifest', applied],
    queryFn: () => posReportsApi.salesManifest(applied as SalesManifestParams),
    enabled: !!applied,
  });
  const reportData = reportQuery.data;
  const hasTransactions = !!reportData && reportData.transactions.length > 0;

  const onFilter = () => {
    setUpdatedUsers(userNames ?? []);
    // WEB-QUIRK: web sends every form value, the picked user names included.
    const params: SalesManifestParams = {
      from,
      to,
      with_collection_distribution: withCashDistribution,
      sales_outlet_id: salesOutletId,
      counter_ids: counterIds,
      stakeholder_ids: stakeholderIds,
      user_ids: userIds,
      user_names: userNames,
      sales_people: salesPersonNames,
    };
    if (applied && JSON.stringify(applied) === JSON.stringify(params)) void reportQuery.refetch();
    else setApplied(params);
  };

  // ===== Excel (built by the backend) and PDF =====
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [showPdf, setShowPdf] = useState(false);

  // WEB-QUIRK: the export buttons show before any report is loaded, and the Excel file uses the
  // values now in the filter fields.
  const exportExcel = async () => {
    setExporting(true);
    try {
      const buffer = await posReportsApi.salesManifestExcel({
        from,
        to,
        sales_outlet_id: salesOutletId,
        counter_ids: counterIds,
        stakeholder_ids: stakeholderIds,
        user_ids: userIds,
        sales_people: salesPersonNames,
        with_collection_distribution: withCashDistribution,
        separate_vat: separateVAT,
      });
      await shareExcel(
        buffer,
        `Sales Manifest ${readableDate(from, true)}-${readableDate(to, true)}.xlsx`
      );
    } catch {
      setNotice(t.excelError);
    } finally {
      setExporting(false);
    }
  };

  const fileName = reportData
    ? `Sales Manifest ${readableDate(reportData.filters.from, true)} - ${readableDate(
        reportData.filters.to,
        true
      )}`
    : '';
  const html = useMemo(
    () =>
      showPdf && hasTransactions && reportData && organization
        ? salesManifestHtml({
            reportData,
            organization,
            printedBy: authUser?.user?.name,
            userNames: updatedUsers,
            separateVAT,
            financePersonnel,
          })
        : null,
    [
      showPdf,
      hasTransactions,
      reportData,
      organization,
      authUser?.user?.name,
      updatedUsers,
      separateVAT,
      financePersonnel,
    ]
  );

  const onOutletChange = (value: UserOutlet | UserOutlet[] | null) => {
    const outlet = Array.isArray(value) ? (value[0] ?? null) : value;
    setSalesOutletId(outlet ? outlet.id : null);
    setCounters(outlet ? (outlet.counters ?? []) : []);
  };

  // Web shows only a skeleton until the sales people are loaded.
  if (salesPeople.isLoading) {
    return (
      <ReportModal closeLabel={form.labels.close} onClose={onClose}>
        <ProgressBar indeterminate style={styles.progress} />
      </ReportModal>
    );
  }

  return (
    <ReportModal closeLabel={form.labels.close} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: palette.textPrimary }]}>{form.title}</Text>

        <OutletSelector onChange={onOutletChange} />
        {String(salesOutletId) !== 'all' ? (
          <MultiSelect
            label={form.labels.counter}
            options={counters.map((counter) => ({ value: counter.id, label: counter.name }))}
            value={counterIds ?? []}
            onChange={setCounterIds}
          />
        ) : null}
        <MultiSelect
          label={form.labels.clients}
          options={stakeholders.options}
          value={stakeholderIds ?? []}
          loading={stakeholders.isLoading}
          onChange={setStakeholderIds}
        />
        <MultiSelect
          label={form.labels.recordedBy}
          options={users.options}
          value={userIds ?? []}
          loading={users.isLoading}
          onChange={setUserIds}
        />
        <MultiSelect
          label={form.labels.salesPerson}
          options={salesPeople.options}
          value={salesPersonNames ?? []}
          onChange={setSalesPersonNames}
        />
        <DateTimeInput
          label={form.labels.fromDate}
          value={from}
          minDate={organization?.recording_start_date}
          onChange={(value) => setFrom(value ?? dayjs().startOf('day').toISOString())}
        />
        <DateTimeInput
          label={form.labels.toDate}
          value={to}
          minDate={from}
          onChange={(value) => setTo(value ?? dayjs().endOf('day').toISOString())}
        />
        {isVatRegistered ? (
          <Checkbox.Item
            label={form.labels.separateVat}
            status={separateVAT ? 'checked' : 'unchecked'}
            position="leading"
            labelStyle={styles.checkboxLabel}
            style={styles.checkbox}
            onPress={() => setSeparateVAT((value) => !value)}
          />
        ) : null}
        <Checkbox.Item
          label={form.labels.collectionDistribution}
          status={withCashDistribution ? 'checked' : 'unchecked'}
          position="leading"
          labelStyle={styles.checkboxLabel}
          style={styles.checkbox}
          onPress={() => setWithCashDistribution((value) => !value)}
        />

        <ReportActions
          actionLabel={form.labels.filter}
          loading={reportQuery.isFetching}
          onAction={onFilter}
          onExcel={() => void exportExcel()}
          exportingExcel={exporting}
          onPdf={() => hasTransactions && setShowPdf(true)}
        />

        {reportQuery.isFetching ? (
          <ProgressBar indeterminate style={styles.progress} />
        ) : reportQuery.isError ? (
          // Web never leaves its loading skeleton when the request fails.
          <ReportNotice severity="error" message={common.loadFailed} />
        ) : hasTransactions && organization ? (
          <SalesManifestOnScreen
            key={JSON.stringify(applied)}
            reportData={reportData}
            organization={organization}
            separateVAT={separateVAT}
            financePersonnel={financePersonnel}
          />
        ) : null}
      </ScrollView>

      {showPdf && hasTransactions ? (
        <DocumentViewer
          title={form.title}
          fileName={fileName}
          html={html}
          onDismiss={() => setShowPdf(false)}
          printSize={LANDSCAPE_PRINT_SIZE}
        />
      ) : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')}>
          {notice}
        </Snackbar>
      </Portal>
    </ReportModal>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center', marginBottom: 4 },
  checkbox: { paddingHorizontal: 0 },
  checkboxLabel: { textAlign: 'left' },
  progress: { margin: 16 },
});
