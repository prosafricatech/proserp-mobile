import { yupResolver } from '@hookform/resolvers/yup';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useMemo, useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Checkbox, HelperText, Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import * as yup from 'yup';
import { financialReportsApi } from '../../../../api/modules/accounts/financialReports/services';
import type { CashierReportParams } from '../../../../api/modules/accounts/financialReports/types';
import { useAuth } from '../../../../auth/AuthProvider';
import DocumentViewer from '../../../../components/documents/DocumentViewer';
import CostCenterMultiSelect, {
  type CostCenterOption,
} from '../../../../components/form/CostCenterMultiSelect';
import DateTimeInput from '../../../../components/form/DateTimeInput';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import MultiSelect from '../../../../components/form/MultiSelect';
import ReportActions from '../../../../components/common/ReportActions';
import ReportModal from '../../../pos/reports/shared/ReportModal';
import ReportNotice from '../../../pos/reports/shared/ReportNotice';
import { useLedgerOptions } from '../../../pos/reports/shared/reportOptions';
import { cashierReportHtml } from './cashierReportHtml';
import CashierReportOnScreen from './CashierReportOnScreen';

const t = dictionary.posExtra.reports.cashierReport;
const common = dictionary.posExtra.reports.common;

const CASH_GROUPS = ['Cash and cash equivalents'];

type FormValues = CashierReportParams;

// Web validationSchema.
// WEB-QUIRK: yup's array().required() only rejects a missing list, so after picking ledgers and
// clearing them again the report runs with no ledger filter, like web.
const schema = yup.object({
  from: yup.string().required(t.fromDateRequired).typeError(t.fromDateRequired),
  to: yup.string().required(t.toDateRequired).typeError(t.toDateRequired),
  ledger_ids: yup.array().of(yup.string().required(t.ledgerRequired)).required(t.atLeastOneLedger),
});

// Port of live-repo accounts/reports/cashierReport/CashierReport.tsx, opened from the POS
// reports page: cash ledger balances and transactions for a period.
export default function CashierReport({ onClose }: { onClose: () => void }) {
  const { palette } = useAppTheme();
  const { authOrganization, authUser, checkOrganizationPermission } = useAuth();
  const organization = authOrganization?.organization;
  const currencyCode: string | undefined = authOrganization?.base_currency?.code;

  // Clearing the cost centers sends 'all' for a CostCenters:All user (or their whole accessible
  // list otherwise): an empty list matches no cost center on the backend.
  const allCostCenterIds = useMemo(
    () =>
      checkOrganizationPermission(PERMISSIONS.COST_CENTERS_ALL)
        ? ('all' as const)
        : ((authOrganization?.costCenters as CostCenterOption[] | undefined)?.map((cc) => cc.id) ??
          []),
    [checkOrganizationPermission, authOrganization?.costCenters]
  );

  // ===== Filters (web useForm) =====
  const {
    control,
    setValue,
    getValues,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: yupResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      from: dayjs().startOf('day').toISOString(),
      to: dayjs().endOf('day').toISOString(),
      cost_center_ids: allCostCenterIds,
      detailed: false,
    },
  });
  const from = useWatch({ control, name: 'from' });
  const to = useWatch({ control, name: 'to' });
  const ledgerIds = useWatch({ control, name: 'ledger_ids' });
  const detailed = useWatch({ control, name: 'detailed' });
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>([]);
  const ledgers = useLedgerOptions(CASH_GROUPS);

  // ===== Report query =====
  const [applied, setApplied] = useState<FormValues | null>(null);
  const reportQuery = useQuery({
    queryKey: ['accounts', organization?.id, 'cashierReport', applied],
    queryFn: () => financialReportsApi.cashierReport(applied as FormValues),
    enabled: !!applied,
  });
  const reportData = reportQuery.data;

  const onFilter = handleSubmit((values) => {
    if (applied && JSON.stringify(applied) === JSON.stringify(values)) void reportQuery.refetch();
    else setApplied(values);
  });

  // ===== Excel (built by the backend) and PDF =====
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [showPdf, setShowPdf] = useState(false);

  // WEB-QUIRK: the Excel filters, the PDF period and both file names use the values now in the
  // filter fields, even when they were changed after the report was loaded.
  const exportExcel = async () => {
    setExporting(true);
    try {
      const filters = getValues();
      const buffer = await financialReportsApi.cashierReportExcel({
        from: filters.from,
        to: filters.to,
        cost_center_ids: filters.cost_center_ids,
        ledger_ids: filters.ledger_ids,
        detailed: filters.detailed,
      });
      await shareExcel(
        buffer,
        `Cashier Report From ${readableDate(filters.from, true)} To ${readableDate(filters.to, true)}.xlsx`
      );
    } catch {
      // Web only logs the failure.
      setNotice(common.exportFailed);
    } finally {
      setExporting(false);
    }
  };

  const html = useMemo(
    () =>
      showPdf && reportData && organization
        ? cashierReportHtml({
            reportData,
            organization,
            currencyCode,
            printedBy: authUser?.user?.name,
            from,
            to,
          })
        : null,
    [showPdf, reportData, organization, currencyCode, authUser?.user?.name, from, to]
  );

  return (
    <ReportModal closeLabel={t.close} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: palette.textPrimary }]}>{t.title}</Text>

        <View>
          <MultiSelect
            label={t.ledgers}
            options={ledgers.options}
            value={ledgerIds ?? []}
            loading={ledgers.isLoading}
            onChange={(ids) =>
              setValue('ledger_ids', ids, { shouldDirty: true, shouldValidate: true })
            }
          />
          {errors.ledger_ids?.message ? (
            <HelperText type="error">{errors.ledger_ids.message}</HelperText>
          ) : null}
        </View>
        <CostCenterMultiSelect
          label={t.costCenterLabel}
          value={costCenters}
          onChange={(picked) => {
            setCostCenters(picked);
            setValue(
              'cost_center_ids',
              picked.length ? picked.map((costCenter) => costCenter.id) : allCostCenterIds
            );
          }}
        />
        <DateTimeInput
          label={t.from}
          value={from || null}
          minDate={organization?.recording_start_date}
          error={errors.from?.message}
          onChange={(value) =>
            setValue('from', value ?? '', { shouldValidate: true, shouldDirty: true })
          }
        />
        <DateTimeInput
          label={t.to}
          value={to || null}
          minDate={from || null}
          error={errors.to?.message}
          onChange={(value) =>
            setValue('to', value ?? '', { shouldValidate: true, shouldDirty: true })
          }
        />
        <Checkbox.Item
          label={t.detailed}
          status={detailed ? 'checked' : 'unchecked'}
          position="leading"
          labelStyle={styles.checkboxLabel}
          style={styles.checkbox}
          onPress={() =>
            setValue('detailed', !detailed, { shouldValidate: true, shouldDirty: true })
          }
        />

        <ReportActions
          actionLabel={t.filter}
          loading={reportQuery.isFetching}
          onAction={() => void onFilter()}
          onExcel={reportData ? () => void exportExcel() : undefined}
          exportingExcel={exporting}
          onPdf={reportData ? () => setShowPdf(true) : undefined}
        />

        {reportQuery.isFetching ? (
          <ProgressBar indeterminate style={styles.progress} />
        ) : reportQuery.isError ? (
          <ReportNotice severity="error" message={common.loadFailed} />
        ) : reportData ? (
          <CashierReportOnScreen
            key={JSON.stringify(applied)}
            reportData={reportData}
            currencyCode={currencyCode}
          />
        ) : null}
      </ScrollView>

      {showPdf && reportData ? (
        <DocumentViewer
          title={t.title}
          fileName={`Cashier Report from ${readableDate(from, true)} to ${readableDate(to, true)}`}
          html={html}
          onDismiss={() => setShowPdf(false)}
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
  progress: { marginTop: 8 },
});
