import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type {
  PeriodNode,
  TrialBalanceGroupedData,
} from '../../../../api/modules/accounts/financialReports/types';
import type { Organization } from '../../../../auth/types';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { pruneZeroNetTree, type PeriodView } from '../periodColumns';
import { PeriodHead, PeriodRow } from '../PeriodFigures';

const t = dictionary.accounts.reports;

// Port of live-repo accounts/reports/"trial balance"/TrialBalanceGroupedOnScreen.jsx: the ledger
// group tree; a group opens into its sub-groups, then its own ledgers. Closed by the TOTAL row.
export default function TrialBalanceGroupedOnScreen({
  reportData,
  organization,
  netOnly = false,
  closingOnly = false,
}: { reportData: TrialBalanceGroupedData; organization?: Organization } & PeriodView) {
  const { palette, isDark } = useAppTheme();
  const [openRows, setOpenRows] = useState<string[]>([]);
  const view = { netOnly, closingOnly };

  const mainColor = organization?.settings?.main_color || '#2113AD';
  const headerColor = isDark ? '#29f096' : mainColor;
  const contrastText = organization?.settings?.contrast_text || '#FFFFFF';

  const toggleRow = (rowId: string) =>
    setOpenRows((previous) =>
      previous.includes(rowId) ? previous.filter((id) => id !== rowId) : [...previous, rowId]
    );

  const renderGroup = (group: PeriodNode, level: number): React.ReactNode => {
    const rowId = `g-${group.id}`;
    const hasChildren = (group.children?.length ?? 0) > 0 || (group.ledgers?.length ?? 0) > 0;
    const isOpen = openRows.includes(rowId);

    return (
      <React.Fragment key={rowId}>
        <PeriodRow
          node={group}
          label={group.name ?? ''}
          level={level}
          expanded={hasChildren ? isOpen : undefined}
          onPress={hasChildren ? () => toggleRow(rowId) : undefined}
          nameBold
          figuresBold
          {...view}
        />
        {isOpen ? group.children?.map((child) => renderGroup(child, level + 1)) : null}
        {isOpen
          ? group.ledgers?.map((ledger) => (
              <PeriodRow
                key={`l-${ledger.id}`}
                node={ledger}
                label={ledger.name ?? ''}
                level={level + 1}
                {...view}
              />
            ))
          : null}
      </React.Fragment>
    );
  };

  const groups =
    (netOnly
      ? reportData.groups?.map((group) => pruneZeroNetTree(group, closingOnly))
      : reportData.groups) ?? [];

  return (
    <View style={[styles.table, { backgroundColor: palette.paper }]}>
      <PeriodHead
        leadingLabels={[t.trialBalance.ledgerGroup.toUpperCase()]}
        filters={reportData.filters}
        backgroundColor={headerColor}
        color={contrastText}
        {...view}
      />
      {groups.map((group) => renderGroup(group, 0))}
      <PeriodRow
        node={reportData.totals}
        label={t.common.total.toUpperCase()}
        figuresBold
        backgroundColor={mainColor}
        color={contrastText}
        {...view}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  table: { borderRadius: 4, overflow: 'hidden', elevation: 1, marginTop: 8 },
});
