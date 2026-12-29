import { useInfiniteQuery } from '@tanstack/react-query';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Button,
  Chip,
  Divider,
  IconButton,
  Searchbar,
  Text,
} from 'react-native-paper';
import {
  payrollRunsApi,
  type RunPayslip,
} from '../../../api/modules/humanResources/payrollRuns/services';
import { useAuth } from '../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary } from '../../../i18n';
import { fonts, type Palette } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { useOpenEmployeeProfile } from '../employees/useOpenEmployeeProfile';
import { formatMoney, getEmployeeName, processPayslips } from '../payroll/payrollUtils';
import { payrollRunKeys, useOrganizationId } from './payrollRunShared';

const t = dictionary.hr.payrollRuns.payslipsList;
const statusNames = dictionary.hr.payrollRuns.status as Record<string, string>;
const common = dictionary.masters.common;
const PAGE_SIZE = 10;

export type ProcessedPayslip = ReturnType<typeof processPayslips<RunPayslip>>[number];

type Props = {
  payrollRunId: number;
  runStatus: string;
  isPosted: boolean;
  onViewPayslip: (payslip: ProcessedPayslip) => void;
  // The run's full (processed) payslips: only used to notice when payments change something
  // so the server-paginated list refetches.
  allPayslips: ProcessedPayslip[];
};

// Per-row paid / partially paid / run-status label and colour (web usePayslipRow).
function rowStatus(
  payslip: ProcessedPayslip,
  runStatus: string,
  isPosted: boolean,
  palette: Palette
) {
  const netSalary = payslip.net_salary || 0;
  const paidAmount = payslip.paid_amount ?? 0;
  const balanceRemaining = payslip.balance_remaining ?? Math.max(0, netSalary - paidAmount);
  const isRowPaid = netSalary > 0 && balanceRemaining <= 0.01;
  const isRowPartiallyPaid = !isRowPaid && paidAmount > 0;
  // "partially_paid"/"paid" describe the run in aggregate, so an untouched employee on such a
  // run is "Unpaid".
  const runStatusRaw = (runStatus || '').toLowerCase();
  const label = isRowPaid
    ? statusNames.paid
    : isRowPartiallyPaid
      ? statusNames.partially_paid
      : ['partially_paid', 'paid'].includes(runStatusRaw)
        ? statusNames.unpaid
        : statusNames[(runStatus || 'approved').toLowerCase()] ||
          (runStatus || 'Approved').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const color = isRowPaid
    ? palette.success
    : isRowPartiallyPaid
      ? palette.warning
      : isPosted
        ? palette.primary
        : palette.info;
  return { label, color };
}

function PayslipCard({
  rawPayslip,
  runStatus,
  isPosted,
  onViewPayslip,
}: {
  rawPayslip: RunPayslip;
  runStatus: string;
  isPosted: boolean;
  onViewPayslip: (payslip: ProcessedPayslip) => void;
}) {
  const { palette } = useAppTheme();
  // Same totals the payslip dialog uses, so a row never disagrees with the slip it opens.
  const payslip = useMemo(() => processPayslips([rawPayslip])[0], [rawPayslip]);
  const employee = payslip.employee || payslip;
  const status = rowStatus(payslip, runStatus, isPosted, palette);
  const { checkOrganizationPermission } = useAuth();
  const openEmployeeProfile = useOpenEmployeeProfile();
  const canOpenEmployee =
    checkOrganizationPermission(PERMISSIONS.EMPLOYEES_READ) &&
    !!employee?.id &&
    !payslip.employee?.deleted_at;

  const amount = (label: string, value?: number, color = palette.textPrimary) => (
    <View style={styles.amountCell} key={label}>
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={[styles.amountValue, { color }]}>{formatMoney(value || 0)}</Text>
    </View>
  );

  return (
    <View
      style={[
        styles.card,
        {
          borderColor: palette.divider,
          borderLeftColor: status.color,
          backgroundColor: palette.paper,
        },
      ]}
    >
      <View style={styles.cardHead}>
        <View style={styles.flex}>
          <Text
            numberOfLines={1}
            style={[
              styles.name,
              { color: canOpenEmployee ? palette.primary : palette.textPrimary },
            ]}
            accessibilityRole={canOpenEmployee ? 'link' : undefined}
            onPress={canOpenEmployee ? () => openEmployeeProfile(Number(employee.id)) : undefined}
          >
            {getEmployeeName(employee as Parameters<typeof getEmployeeName>[0])}
          </Text>
          <View style={styles.inline}>
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {employee?.employee_number}
            </Text>
            {payslip.employee?.deleted_at ? (
              <Chip
                compact
                mode="outlined"
                textStyle={[styles.smallChip, { color: palette.warning }]}
              >
                {t.employeeRemoved}
              </Chip>
            ) : null}
          </View>
        </View>
        <Chip
          compact
          style={{ backgroundColor: status.color }}
          textStyle={{ color: palette.primaryContrast }}
        >
          {status.label}
        </Chip>
      </View>

      <View>
        <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
          {t.netPay}
        </Text>
        <Text style={[styles.net, { color: palette.success }]}>
          {formatMoney(payslip.net_salary || 0)}
        </Text>
      </View>
      <Divider />
      <View style={styles.grid}>
        {amount(t.basic, payslip.basic_salary)}
        {amount(t.allowances, payslip.total_allowances)}
        {amount(t.gross, payslip.gross_salary)}
        {amount(t.deductions, payslip.total_deductions)}
        {amount(t.paye, payslip.paye, palette.error)}
      </View>
      <View style={styles.viewRow}>
        <IconButton
          icon="eye-outline"
          size={20}
          iconColor={palette.primary}
          accessibilityLabel={dictionary.tooltips.viewPayslip}
          onPress={() => onViewPayslip(payslip)}
        />
      </View>
    </View>
  );
}

const sum = (rows: ProcessedPayslip[], key: 'paid_amount') =>
  rows.reduce((total, row) => total + (Number(row[key]) || 0), 0);

// Port of live-repo humanResources/payrollRuns/PayslipsList.tsx: the run's payslips, searched
// and paged on the server. Mobile always uses web's small-screen card layout, and pages with
// "Load more" (it sits inside the run's expanded list item).
export default function PayslipsList({
  payrollRunId,
  runStatus,
  isPosted,
  onViewPayslip,
  allPayslips,
}: Props) {
  const { palette } = useAppTheme();
  const orgId = useOrganizationId();
  const [search, setSearch] = useState('');
  const [keyword, setKeyword] = useState('');

  useEffect(() => {
    const timeout = setTimeout(() => setKeyword(search.trim()), 350);
    return () => clearTimeout(timeout);
  }, [search]);

  // Pay/reverse actions refetch the run's details, which changes this fingerprint and re-keys
  // the list so each row's paid state follows.
  const dataVersion = `${runStatus}:${allPayslips.length}:${sum(allPayslips, 'paid_amount')}`;

  // ---- Payslips page query ----
  const query = useInfiniteQuery({
    queryKey: [...payrollRunKeys.payslips(orgId, payrollRunId), { keyword, _v: dataVersion }],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      payrollRunsApi.payslips({
        payroll_run_id: payrollRunId,
        keyword,
        page: pageParam,
        limit: PAGE_SIZE,
      }),
    getNextPageParam: (last, pages) => {
      if (last.last_page != null) {
        const current = last.current_page ?? pages.length;
        return current < last.last_page ? current + 1 : undefined;
      }
      return (last.data?.length ?? 0) === PAGE_SIZE ? pages.length + 1 : undefined;
    },
  });
  const payslips = useMemo(
    () => query.data?.pages.flatMap((page) => page.data ?? []) ?? [],
    [query.data]
  );

  return (
    <View style={styles.container}>
      <Searchbar
        placeholder={common.search}
        value={search}
        onChangeText={setSearch}
        style={{ backgroundColor: palette.paper }}
      />
      {query.isLoading ? (
        <ActivityIndicator style={styles.loading} />
      ) : payslips.length === 0 ? (
        <Text style={[styles.empty, { color: palette.textSecondary }]}>{common.noResults}</Text>
      ) : (
        payslips.map((payslip) => (
          <PayslipCard
            key={payslip.id}
            rawPayslip={payslip}
            runStatus={runStatus}
            isPosted={isPosted}
            onViewPayslip={onViewPayslip}
          />
        ))
      )}
      {query.hasNextPage ? (
        <Button
          mode="outlined"
          loading={query.isFetchingNextPage}
          disabled={query.isFetchingNextPage}
          onPress={() => query.fetchNextPage()}
        >
          {common.loadMore}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  loading: { paddingVertical: 16 },
  empty: { textAlign: 'center', paddingVertical: 12 },
  flex: { flex: 1 },
  card: { borderWidth: 1, borderLeftWidth: 4, borderRadius: 10, padding: 12, gap: 10 },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  name: { fontFamily: fonts.semiBold },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  smallChip: { fontSize: 11 },
  net: { fontFamily: fonts.bold, fontSize: 22 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  amountCell: { width: '50%' },
  amountValue: { fontFamily: fonts.semiBold },
  viewRow: { flexDirection: 'row', justifyContent: 'flex-end' },
});
