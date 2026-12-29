// Port of live-repo humanResources/payrollPeriods/tabs/PayrollPeriodStatutoryTab.tsx.
import { useMutation, useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Button,
  Divider,
  Icon,
  IconButton,
  Portal,
  Snackbar,
  Text,
} from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { shareDownloadedFile } from '../../../../api/modules/humanResources/payrollPeriods/download';
import { payrollPeriodsApi } from '../../../../api/modules/humanResources/payrollPeriods/services';
import { useAuth } from '../../../../auth/AuthProvider';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { MONTH_KEYS, periodQueryKey } from '../periodUtils';

const t = dictionary.hr.payrollPeriods;

type Props = {
  payrollPeriodId: number;
  year: number;
  month: number;
};

type Section = 'paye' | 'deductions' | 'contributions';

type DownloadRow = {
  key: string;
  label: string;
  count: number;
  total: number;
  section: Section;
  typeId?: number;
};

const formatTotal = (value: number) =>
  Number(value || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const lineCount = (count: number) =>
  (count === 1 ? t.statutoryTab.lineSingular : t.statutoryTab.linePlural).replace(
    '{count}',
    String(count)
  );

const SECTION_ICONS: Record<Section, string> = {
  paye: 'receipt-text-outline',
  deductions: 'wallet-outline',
  contributions: 'piggy-bank-outline',
};

function SummaryCard({
  icon,
  label,
  count,
  total,
  color,
}: {
  icon: string;
  label: string;
  count: number;
  total: number;
  color: string;
}) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.summaryCard, { borderColor: palette.divider }]}>
      <View style={[styles.summaryIcon, { backgroundColor: `${color}1A` }]}>
        <Icon source={icon} size={22} color={color} />
      </View>
      <View style={styles.flex}>
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {label}
        </Text>
        <Text style={[styles.summaryTotal, { color: palette.textPrimary }]}>
          {formatTotal(total)}
        </Text>
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {lineCount(count)}
        </Text>
      </View>
    </View>
  );
}

export default function PayrollPeriodStatutoryTab({ payrollPeriodId, year, month }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const monthName =
    (MONTH_KEYS[month] && (t.common.months as Record<string, string>)[MONTH_KEYS[month]]) || month;

  // ---- Schedule ----
  const scheduleQuery = useQuery({
    queryKey: [
      ...periodQueryKey(authOrganization?.organization.id),
      'statutorySchedule',
      payrollPeriodId,
    ],
    queryFn: () => payrollPeriodsApi.statutorySchedule(payrollPeriodId),
  });
  const schedule = scheduleQuery.data?.data || scheduleQuery.data;

  // ---- Downloads (web triggers a browser download; mobile opens the share sheet) ----
  const downloadSection = useMutation({
    mutationFn: async ({ section, typeId }: { section: string; typeId?: number }) => {
      const file = await payrollPeriodsApi.statutoryScheduleExcel(payrollPeriodId, {
        section,
        typeId,
      });
      // WEB-QUIRK kept: web names the file after the section only, not the scheme.
      await shareDownloadedFile(
        file,
        `Statutory Schedule - ${section} - ${monthName} ${year}.xlsx`
      );
    },
    onSuccess: () => setNotice(t.statutoryTab.messages.downloaded),
    onError: (error) => setNotice(getErrorMessage(error)),
    onSettled: () => setDownloadingKey(null),
  });

  const downloadAll = useMutation({
    mutationFn: async () => {
      const file = await payrollPeriodsApi.statutoryScheduleExcel(payrollPeriodId, {
        section: 'all',
      });
      await shareDownloadedFile(file, `Statutory Schedule - ${monthName} ${year}.xlsx`);
    },
    onSuccess: () => setNotice(t.statutoryTab.messages.scheduleDownloaded),
    onError: (error) => setNotice(getErrorMessage(error)),
  });

  const handleDownloadRow = (row: DownloadRow) => {
    setDownloadingKey(row.key);
    downloadSection.mutate({ section: row.section, typeId: row.typeId });
  };

  // ---- Rows ----
  const totalLines =
    (schedule?.paye?.length || 0) +
    (schedule?.deductions?.length || 0) +
    (schedule?.contributions?.length || 0);

  const downloadRows: DownloadRow[] = [];
  if (schedule?.paye?.length) {
    downloadRows.push({
      key: 'paye',
      label: t.statutoryTab.paye,
      count: schedule.paye.length,
      total: schedule.totals?.paye || 0,
      section: 'paye',
    });
  }
  (schedule?.deduction_schemes || []).forEach((scheme: any) => {
    downloadRows.push({
      key: `deduction-${scheme.id}`,
      label: scheme.name,
      count: scheme.count,
      total: scheme.total,
      section: 'deductions',
      typeId: scheme.id,
    });
  });
  (schedule?.contribution_schemes || []).forEach((scheme: any) => {
    downloadRows.push({
      key: `contribution-${scheme.id}`,
      label: scheme.name,
      count: scheme.count,
      total: scheme.total,
      section: 'contributions',
      typeId: scheme.id,
    });
  });

  const sectionColor: Record<Section, string> = {
    paye: palette.primary,
    deductions: palette.warning,
    contributions: palette.success,
  };

  return (
    <View style={styles.container}>
      <View style={[styles.alert, { borderColor: palette.info }]}>
        <Text style={[styles.heading, { color: palette.textPrimary }]}>
          {t.statutoryTab.heading
            .replace('{month}', String(monthName))
            .replace('{year}', String(year))}
        </Text>
        <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
          {t.statutoryTab.intro}
        </Text>
      </View>

      {scheduleQuery.isLoading ? (
        <ActivityIndicator style={styles.loading} />
      ) : totalLines === 0 ? (
        <View style={[styles.alert, { borderColor: palette.info }]}>
          <Text style={{ color: palette.textPrimary }}>{t.statutoryTab.empty}</Text>
        </View>
      ) : (
        <>
          <SummaryCard
            icon={SECTION_ICONS.paye}
            label={t.statutoryTab.paye}
            count={schedule?.paye?.length || 0}
            total={schedule?.totals?.paye || 0}
            color={sectionColor.paye}
          />
          <SummaryCard
            icon={SECTION_ICONS.deductions}
            label={t.statutoryTab.deductions}
            count={schedule?.deductions?.length || 0}
            total={schedule?.totals?.deductions || 0}
            color={sectionColor.deductions}
          />
          <SummaryCard
            icon={SECTION_ICONS.contributions}
            label={t.statutoryTab.employerContributions}
            count={schedule?.contributions?.length || 0}
            total={schedule?.totals?.contributions || 0}
            color={sectionColor.contributions}
          />

          <View style={[styles.downloads, { borderColor: palette.divider }]}>
            <View style={styles.downloadsHeader}>
              <Text style={[styles.heading, styles.flex, { color: palette.textPrimary }]}>
                {t.statutoryTab.downloadIndividually}
              </Text>
              <Button
                mode="outlined"
                compact
                icon="folder-zip-outline"
                disabled={downloadAll.isPending}
                onPress={() => downloadAll.mutate()}
              >
                {downloadAll.isPending ? t.statutoryTab.downloading : t.statutoryTab.downloadAll}
              </Button>
            </View>
            <Divider />
            {downloadRows.map((row, index) => (
              <View key={row.key}>
                <View style={styles.downloadRow}>
                  <Icon
                    source={SECTION_ICONS[row.section]}
                    size={22}
                    color={sectionColor[row.section]}
                  />
                  <View style={styles.flex}>
                    <Text style={{ color: palette.textPrimary }}>{row.label}</Text>
                    <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                      {`${lineCount(row.count)} — ${formatTotal(row.total)}`}
                    </Text>
                  </View>
                  {downloadingKey === row.key ? (
                    <ActivityIndicator size={20} style={styles.rowSpinner} />
                  ) : (
                    <IconButton
                      icon="download-outline"
                      accessibilityLabel={t.statutoryTab.downloadRow.replace('{label}', row.label)}
                      onPress={() => handleDownloadRow(row)}
                    />
                  )}
                </View>
                {index < downloadRows.length - 1 ? <Divider /> : null}
              </View>
            ))}
          </View>
        </>
      )}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  alert: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 4 },
  heading: { fontFamily: fonts.semiBold },
  loading: { paddingVertical: 24 },
  flex: { flex: 1 },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  summaryIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryTotal: { fontFamily: fonts.bold, fontSize: 18 },
  downloads: { borderWidth: 1, borderRadius: 10, overflow: 'hidden' },
  downloadsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  downloadRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 12 },
  rowSpinner: { margin: 14 },
});
