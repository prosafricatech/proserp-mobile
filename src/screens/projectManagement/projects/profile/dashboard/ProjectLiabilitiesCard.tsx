// Port of the Creditors / Debtors card of live-repo projectManagement/projects/profile/dashboard/
// ProjectDashboard.jsx: the project's Accounts Payable and Accounts Receivable group trees as at
// now, counting only journals tagged with the project's cost center. Subgroups expand and
// collapse; a ledger's amount opens its statement, the total opens the summary document.
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, SegmentedButtons, Text } from 'react-native-paper';
import { financialReportsApi } from '../../../../../api/modules/accounts/financialReports/services';
import type { Project } from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import ReportNotice from '../../../../pos/reports/shared/ReportNotice';
import { projectKeys } from '../../../projectQueries';
import {
  flattenGroupRows,
  flattenLedgers,
  formatAmount,
  projectCostCenterIds,
  projectStartDate,
  sumLedgers,
  type CreditorsReport,
  type DebtorsReport,
  type LiabilityGroup,
  type LiabilityKind,
  type LiabilityLedger,
  type SummaryRow,
} from './dashboardData';
import { CardLoading, DashboardCard, TotalRow } from './dashboardUi';
import type { LiabilitiesPayload } from './ProjectLiabilityDocumentDialog';

const t = dictionary.projectManagement.dashboard;

// How far each tree level is indented (web pl: level * 2).
const INDENT = 16;

export type LiabilitiesDocument = { kind: LiabilityKind; rows: SummaryRow[]; total: number };

type Props = {
  project: Project;
  // Web handleOpenDocumentDialog('liabilities'): the summary of the open tab.
  onOpenDocument: (document: LiabilitiesDocument) => void;
  // Web ProjectLiabilityDocumentDialog: one ledger's statement.
  onOpenLedger: (payload: LiabilitiesPayload) => void;
};

export default function ProjectLiabilitiesCard({ project, onOpenDocument, onOpenLedger }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organization = authOrganization?.organization;
  const [kind, setKind] = useState<LiabilityKind>('creditors');
  // Expanded subgroups (the root group is always open).
  const [openGroupRows, setOpenGroupRows] = useState<string[]>([]);

  // ===== Creditors and debtors queries =====
  // Only this project's own postings: not the journals without a cost center, which the
  // organization-wide reports count in every selection. Web falls back to the project id.
  const reportParams = () => ({
    as_at: dayjs().toISOString(),
    cost_center_ids: [project.cost_center?.id ?? project.id],
    only_tagged_journals: true,
  });

  const creditorsQuery = useQuery({
    queryKey: projectKeys.projects.liabilities(organization?.id, project.id, 'creditors'),
    queryFn: () => financialReportsApi.creditors<CreditorsReport>(reportParams()),
  });
  const debtorsQuery = useQuery({
    queryKey: projectKeys.projects.liabilities(organization?.id, project.id, 'debtors'),
    queryFn: () => financialReportsApi.debtors<DebtorsReport>(reportParams()),
  });

  // ===== Derived figures =====
  const creditorsRoot = creditorsQuery.data?.creditors;
  const debtorsRoot = debtorsQuery.data?.debtors;
  const creditorLedgers = flattenLedgers(creditorsRoot, 'CR');
  const debtorLedgers = flattenLedgers(debtorsRoot, 'DR');

  const isCreditors = kind === 'creditors';
  const root = isCreditors ? creditorsRoot : debtorsRoot;
  const ledgers = isCreditors ? creditorLedgers : debtorLedgers;
  const total = sumLedgers(ledgers);
  // Deliberate deviation: web shows the creditors' loading state on both tabs; each tab waits
  // for its own report here.
  const loading = isCreditors ? creditorsQuery.isLoading : debtorsQuery.isLoading;

  // WEB-QUIRK: web lets the total open the summary document only when the project has debtor
  // ledgers (canOpenDebtorsPdf), on the Creditors tab as well.
  const canOpenDocument = debtorLedgers.length > 0;

  // ===== Handlers =====
  const toggleGroupRow = (rowKey: string) =>
    setOpenGroupRows((previous) =>
      previous.includes(rowKey) ? previous.filter((key) => key !== rowKey) : [...previous, rowKey]
    );

  // The statement runs from the project's start to now, for the project's cost center.
  const openLedger = (ledger: LiabilityLedger, increasesWith: 'DR' | 'CR') =>
    onOpenLedger({
      from: projectStartDate(project, organization),
      to: dayjs().toISOString(),
      cost_center_ids: projectCostCenterIds(project),
      with_item_description: true,
      ledger_id: ledger.id,
      liabilityName: ledger.name,
      increasesWith,
    });

  const openDocument = () => onOpenDocument({ kind, rows: flattenGroupRows(root), total });

  // ===== Tree =====
  const renderGroup = (
    node: LiabilityGroup,
    level: number,
    increasesWith: 'DR' | 'CR',
    keyPrefix: string
  ): React.ReactNode => {
    const hasChildren = (node.children?.length ?? 0) > 0 || (node.ledgers?.length ?? 0) > 0;
    const rowKey = `${keyPrefix}-g-${node.id}`;
    const isOpen = level === 0 || openGroupRows.includes(rowKey);
    const expandable = level > 0 && hasChildren;

    return (
      <React.Fragment key={rowKey}>
        <Pressable
          onPress={() => toggleGroupRow(rowKey)}
          disabled={!expandable}
          accessibilityRole={expandable ? 'button' : undefined}
          accessibilityState={expandable ? { expanded: isOpen } : undefined}
          style={({ pressed }) => [
            styles.row,
            { borderTopColor: palette.divider },
            pressed ? { backgroundColor: palette.background } : null,
          ]}
        >
          <View style={[styles.nameWrap, { paddingLeft: level * INDENT }]}>
            {expandable ? (
              <Icon
                source={isOpen ? 'chevron-down' : 'chevron-right'}
                size={18}
                color={palette.textSecondary}
              />
            ) : null}
            <Text style={[styles.name, styles.bold, { color: palette.textPrimary }]}>
              {node.name}
            </Text>
          </View>
          <Text
            style={[
              styles.amount,
              styles.bold,
              { color: Number(node.amount) < 0 ? palette.error : palette.textPrimary },
            ]}
          >
            {formatAmount(node.amount)}
          </Text>
        </Pressable>

        {isOpen
          ? (node.children ?? []).map((child) =>
              renderGroup(child, level + 1, increasesWith, keyPrefix)
            )
          : null}

        {isOpen
          ? (node.ledgers ?? []).map((ledger) => (
              <View
                key={`${keyPrefix}-l-${ledger.id}`}
                style={[styles.row, { borderTopColor: palette.divider }]}
              >
                <Text
                  style={[
                    styles.name,
                    { color: palette.textPrimary, paddingLeft: (level + 1) * INDENT },
                  ]}
                >
                  {ledger.name}
                </Text>
                <Pressable
                  onPress={() => openLedger(ledger, increasesWith)}
                  accessibilityRole="button"
                  accessibilityHint={format(t.clickToViewStatement, { name: ledger.name })}
                  hitSlop={8}
                  style={({ pressed }) => (pressed ? styles.pressed : null)}
                >
                  <Text
                    style={[
                      styles.amount,
                      { color: Number(ledger.amount) < 0 ? palette.error : palette.textPrimary },
                    ]}
                  >
                    {formatAmount(ledger.amount)}
                  </Text>
                </Pressable>
              </View>
            ))
          : null}
      </React.Fragment>
    );
  };

  return (
    // Web puts the Creditors / Debtors tabs in the card header.
    <DashboardCard
      title={
        <SegmentedButtons
          value={kind}
          onValueChange={(value) => setKind(value as LiabilityKind)}
          buttons={[
            { value: 'creditors', label: t.creditors },
            { value: 'debtors', label: t.debtors },
          ]}
          style={styles.tabs}
        />
      }
    >
      {loading ? (
        <CardLoading />
      ) : root && ledgers.length ? (
        renderGroup(root, 0, isCreditors ? 'CR' : 'DR', isCreditors ? 'cr' : 'db')
      ) : (
        <ReportNotice message={isCreditors ? t.noCreditorsFound : t.noDebtorsFound} />
      )}

      <TotalRow
        label={t.total}
        amount={formatAmount(total)}
        onPress={canOpenDocument ? openDocument : undefined}
      />
    </DashboardCard>
  );
}

const styles = StyleSheet.create({
  tabs: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  nameWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 2 },
  name: { flex: 1 },
  amount: { textAlign: 'right' },
  bold: { fontFamily: fonts.bold },
  pressed: { opacity: 0.6 },
});
