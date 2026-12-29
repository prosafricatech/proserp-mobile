// Port of live-repo organizations/accessControlReports/ApprovalChainsReport.tsx: every approval
// chain of the organization: its process type, cost center and department ("All" when it has
// none), its status (green while active) and its levels in position order, or "No levels
// configured". Web's table (Process Type | Cost Center | Department | Status | Levels) becomes
// one card per chain. The PDF button opens ApprovalChainsPdfDocument (approvalChainsHtml) and
// records the export, as web's toggle does.

import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { accessControlReportsApi } from '../../../api/modules/accessControlReports/services';
import type {
  ReportApprovalChain,
  ReportApprovalChainLevel,
} from '../../../api/modules/accessControlReports/types';
import { useAuth } from '../../../auth/AuthProvider';
import DocumentViewer from '../../../components/documents/DocumentViewer';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { accessControlKeys, REPORT_QUERY_OPTIONS } from './accessControlQueries';
import { approvalChainsHtml, PRINT_SIZE } from './accessControlReportsHtml';
import {
  Caption,
  CardTitle,
  Field,
  Muted,
  Pill,
  ReportCard,
  ReportEmpty,
  ReportStatus,
  ReportToolbar,
  usePdfToggle,
} from './ReportParts';

const t = dictionary.admin.accessControlReports;

const NO_CHAINS: ReportApprovalChain[] = [];

export default function ApprovalChainsReport({ header }: { header: React.ReactElement }) {
  const { authOrganization, authUser } = useAuth();
  const organization = authOrganization?.organization;
  const organizationId = organization?.id;

  // ===== Report =====
  const reportQuery = useQuery({
    queryKey: accessControlKeys.approvalChains(organizationId),
    queryFn: () => accessControlReportsApi.approvalChains(),
    enabled: organizationId != null,
    ...REPORT_QUERY_OPTIONS,
  });
  const chains = reportQuery.data ?? NO_CHAINS;

  // ===== PDF =====
  const pdf = usePdfToggle(accessControlReportsApi.markApprovalChainsPdfExported);

  return (
    <>
      <FlatList
        data={reportQuery.isFetching ? NO_CHAINS : chains}
        keyExtractor={(chain) => String(chain.id)}
        renderItem={({ item }) => <ChainCard chain={item} />}
        ListHeaderComponent={
          <View style={styles.header}>
            {header}
            <ReportToolbar onPdf={pdf.open} />
            <ReportStatus query={reportQuery} />
          </View>
        }
        ListEmptyComponent={<ReportEmpty query={reportQuery} />}
        contentContainerStyle={styles.content}
      />

      {pdf.visible && organization ? (
        <DocumentViewer
          title={t.tabs.approvalChains}
          fileName={t.fileNames.approvalChains}
          // Web shows the PDF once the report has loaded.
          html={
            reportQuery.isFetching
              ? null
              : approvalChainsHtml({
                  chains,
                  organization,
                  userName: authUser?.user?.name,
                  printedOn: pdf.printedOn,
                })
          }
          printSize={PRINT_SIZE}
          onDismiss={pdf.close}
        />
      ) : null}
    </>
  );
}

/** Web's level line: "1. Label — Role". */
const levelLine = (level: ReportApprovalChainLevel) =>
  `${level.position_index}. ${level.label ? `${level.label} — ` : ''}` +
  // WEB-QUIRK: on screen web shows "No levels configured" for a level without a role (its PDF
  // says "(role deleted)").
  `${level.role?.name || t.approvalChains.noLevels}`;

/** One chain: its process type and status, its scope, then its levels. */
function ChainCard({ chain }: { chain: ReportApprovalChain }) {
  const { palette } = useAppTheme();
  const levels = [...(chain.levels ?? [])].sort((a, b) => a.position_index - b.position_index);

  return (
    <ReportCard>
      <View style={styles.titleRow}>
        <View style={styles.flex}>
          <CardTitle>{chain.process_type}</CardTitle>
        </View>
        <Pill
          label={chain.status}
          color={chain.status === 'active' ? palette.success : undefined}
          accessibilityLabel={`${t.approvalChains.status}: ${chain.status}`}
        />
      </View>
      <Field label={t.approvalChains.costCenter} value={chain.cost_center?.name || t.reports.all} />
      <Field label={t.approvalChains.department} value={chain.department?.name || t.reports.all} />

      <Caption>{t.approvalChains.levels}</Caption>
      {levels.length ? (
        levels.map((level) => (
          <Text key={level.id} variant="bodyMedium" style={{ color: palette.textPrimary }}>
            {levelLine(level)}
          </Text>
        ))
      ) : (
        <Muted>{t.approvalChains.noLevels}</Muted>
      )}
    </ReportCard>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  header: { gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
});
