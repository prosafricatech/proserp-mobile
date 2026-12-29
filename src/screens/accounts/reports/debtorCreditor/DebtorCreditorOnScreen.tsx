import dayjs from 'dayjs';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { DebtorCreditorData } from '../../../../api/modules/accounts/financialReports/otherReportsTypes';
import type { PeriodNode } from '../../../../api/modules/accounts/financialReports/types';
import type { Organization } from '../../../../auth/types';
import { documentColors } from '../../../../components/documents/documentHtml';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import ProjectLiabilityDocumentDialog, {
  type LiabilitiesPayload,
} from '../../../projectManagement/projects/profile/dashboard/ProjectLiabilityDocumentDialog';
import { pruneZeroNetTree, type PeriodView } from '../periodColumns';
import { PeriodHead, PeriodRow } from '../PeriodFigures';

const t = dictionary.accounts.reports;

// Port of live-repo accounts/reports/debtorCreditor/DebtorCreditorOnScreen.jsx: the Accounts
// Receivable (debtors) or Accounts Payable (creditors) group tree with its Opening / Current /
// Closing figures. Subgroups expand and collapse; a ledger's figures open its statement for the
// report's period (the project liability document).
export default function DebtorCreditorOnScreen({
  reportData,
  organization,
  netOnly = false,
  closingOnly = false,
}: {
  reportData: DebtorCreditorData;
  organization: Organization;
} & PeriodView) {
  const { palette } = useAppTheme();
  const { main, contrast } = documentColors(organization);
  const view = { netOnly, closingOnly };

  const [openRows, setOpenRows] = useState<string[]>([]);
  const [liabilitiesPayload, setLiabilitiesPayload] = useState<LiabilitiesPayload | null>(null);

  const rawRootGroup = reportData.debtors || reportData.creditors;
  const rootGroup =
    rawRootGroup && netOnly ? pruneZeroNetTree(rawRootGroup, closingOnly) : rawRootGroup;
  // Debtors are rooted at the Accounts Receivable group (increases with debit), creditors at
  // Accounts Payable (increases with credit).
  const increasesWith = reportData.debtors ? 'DR' : 'CR';

  if (!rootGroup) return null;

  const toggleRow = (rowId: string) =>
    setOpenRows((previous) =>
      previous.includes(rowId) ? previous.filter((id) => id !== rowId) : [...previous, rowId]
    );

  const handleViewLedger = (ledger: PeriodNode) => {
    const { filters } = reportData;
    setLiabilitiesPayload({
      from: filters?.from
        ? dayjs(filters.from).toISOString()
        : dayjs(organization.recording_start_date).toISOString(),
      to: filters?.to ? dayjs(filters.to).toISOString() : dayjs().toISOString(),
      cost_center_ids: (filters?.cost_centers ?? []).map((costCenter) => Number(costCenter.id)),
      with_item_description: true,
      ledger_id: Number(ledger.id),
      liabilityName: ledger.name,
      increasesWith,
    });
  };

  const renderGroup = (group: PeriodNode, level: number): React.ReactNode => {
    const rowId = `g-${group.id}`;
    const hasChildren = (group.children?.length ?? 0) > 0 || (group.ledgers?.length ?? 0) > 0;
    const isOpen = level === 0 || openRows.includes(rowId);
    const expandable = level > 0 && hasChildren;

    return (
      <React.Fragment key={rowId}>
        <PeriodRow
          {...view}
          node={group}
          label={group.name ?? ''}
          level={level}
          expanded={expandable ? isOpen : undefined}
          onPress={expandable ? () => toggleRow(rowId) : undefined}
          nameBold
          figuresBold
          backgroundColor={level === 0 ? main : palette.background}
          color={level === 0 ? contrast : undefined}
        />
        {isOpen ? (group.children ?? []).map((child) => renderGroup(child, level + 1)) : null}
        {isOpen
          ? (group.ledgers ?? []).map((ledger, index) => (
              <PeriodRow
                {...view}
                key={`l-${ledger.id}`}
                node={ledger}
                label={ledger.name ?? ''}
                level={level + 1}
                onPressFigures={() => handleViewLedger(ledger)}
                figuresHint={dictionary.tooltips.clickToViewStatement}
                backgroundColor={index % 2 === 0 ? palette.paper : palette.background}
              />
            ))
          : null}
      </React.Fragment>
    );
  };

  return (
    <>
      <View
        style={[styles.table, { borderColor: palette.divider, backgroundColor: palette.paper }]}
      >
        <PeriodHead
          {...view}
          leadingLabels={[t.debtorCreditor.name]}
          filters={reportData.filters}
          backgroundColor={main}
          color={contrast}
        />
        {renderGroup(rootGroup, 0)}
        <PeriodRow
          {...view}
          node={reportData.total ?? {}}
          label={t.common.total}
          figuresBold
          backgroundColor={main}
          color={contrast}
        />
      </View>

      {liabilitiesPayload ? (
        <ProjectLiabilityDocumentDialog
          liabilitiesPayload={liabilitiesPayload}
          onClose={() => setLiabilitiesPayload(null)}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  table: { borderWidth: 1, borderRadius: 8, overflow: 'hidden', marginTop: 16 },
});
