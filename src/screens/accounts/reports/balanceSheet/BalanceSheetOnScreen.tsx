import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type {
  BalanceSheetData,
  PeriodNode,
} from '../../../../api/modules/accounts/financialReports/types';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { hasPeriodActivity, pruneZeroNetTree, type PeriodView } from '../periodColumns';
import { PeriodHead, PeriodRow } from '../PeriodFigures';

const t = dictionary.accounts.reports;

// Port of live-repo accounts/reports/"balance sheet"/BalanceSheetOnScreen.jsx: the top-level
// components (assets, liabilities, equity...) expand into their groups; every expanded node is
// followed by its own "Total <name>" row (the node already carries the rolled-up figures).
export default function BalanceSheetOnScreen({
  reportData,
  netOnly = false,
  closingOnly = false,
}: { reportData: BalanceSheetData } & PeriodView) {
  const { palette } = useAppTheme();
  const [openRows, setOpenRows] = useState<PeriodNode['id'][]>([]);
  const view = { netOnly, closingOnly };

  const toggleRow = (rowId: PeriodNode['id']) =>
    setOpenRows((previous) =>
      previous.includes(rowId) ? previous.filter((id) => id !== rowId) : [...previous, rowId]
    );

  const renderChildren = (parent: PeriodNode, level: number): React.ReactNode => (
    <>
      {(parent.children ?? [])
        .filter((node) => hasPeriodActivity(node, closingOnly))
        .map((child) => {
          const isOpen = openRows.includes(child.id);
          const hasChildren = (child.children?.length ?? 0) > 0;
          return (
            <React.Fragment key={String(child.id)}>
              {/* WEB-QUIRK: a ledger row toggles too; "open" only makes it bold. */}
              <PeriodRow
                {...view}
                node={child}
                label={child.name ?? ''}
                level={level}
                expanded={hasChildren ? isOpen : undefined}
                onPress={() => toggleRow(child.id)}
                nameBold={isOpen}
                figuresBold={isOpen}
              />
              {isOpen && hasChildren ? renderChildren(child, level + 1) : null}
            </React.Fragment>
          );
        })}
      <PeriodRow
        {...view}
        node={parent}
        label={`${t.common.total} ${parent.name ?? ''}`}
        level={level}
      />
    </>
  );

  const components =
    (netOnly
      ? reportData.balanceSheetData?.map((node) => pruneZeroNetTree(node, closingOnly))
      : reportData.balanceSheetData) ?? [];

  return (
    <View style={[styles.table, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <PeriodHead
        {...view}
        leadingLabels={[t.balanceSheet.category.toUpperCase()]}
        filters={reportData.filters}
      />
      {components.map((component) => {
        const isOpen = openRows.includes(component.id);
        const hasChildren = (component.children?.length ?? 0) > 0;
        return (
          <React.Fragment key={String(component.id)}>
            <PeriodRow
              {...view}
              node={component}
              label={component.name ?? ''}
              expanded={hasChildren ? isOpen : undefined}
              onPress={() => toggleRow(component.id)}
              nameBold={isOpen}
            />
            {hasPeriodActivity(component, closingOnly) && isOpen && hasChildren
              ? renderChildren(component, 1)
              : null}
          </React.Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  table: { borderWidth: 1, borderRadius: 8, overflow: 'hidden', marginTop: 8 },
});
