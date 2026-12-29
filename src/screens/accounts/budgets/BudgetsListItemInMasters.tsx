import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Text } from 'react-native-paper';
import type { BudgetListRow } from '../../../api/modules/accounts/budgets/services';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import BudgetsAccordionDetails from '../../projectManagement/projects/profile/budgets/BudgetsAccordionDetails';
import BudgetsItemActions from '../../projectManagement/projects/profile/budgets/BudgetsItemActions';

const t = dictionary.accountsExtra.budgets;
const tips = dictionary.tooltips;

type Props = {
  budget: BudgetListRow;
  onNotice: (message: string) => void;
};

// Port of live-repo accounts/budgets/BudgetsListItemInMaters.tsx: the budget's name and period,
// expanding into its actions and details (web accordion → expandable card).
export default function BudgetsListItemInMasters({ budget, onNotice }: Props) {
  const { palette } = useAppTheme();
  const [expanded, setExpanded] = useState(false);
  // Web keeps the accordion details mounted once rendered, so the expense filter survives a
  // collapse; mount them on first expand and hide them while collapsed.
  const [detailsMounted, setDetailsMounted] = useState(false);
  const startDate = readableDate(budget.start_date, false);
  const endDate = readableDate(budget.end_date, false);

  const toggle = () => {
    setDetailsMounted(true);
    setExpanded((value) => !value);
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: palette.paper,
          borderColor: palette.divider,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityHint={expanded ? t.mobile.collapse : t.mobile.expand}
        onPress={toggle}
        style={styles.summary}
      >
        <Icon
          source={expanded ? 'minus-box-outline' : 'plus-box-outline'}
          size={22}
          color={expanded ? palette.primary : palette.textSecondary}
        />
        <View style={styles.summaryBody}>
          <Text
            numberOfLines={1}
            style={[styles.title, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.name}: ${budget.name}`}
          >
            {budget.name}
          </Text>
          <View style={styles.dates}>
            <Text
              numberOfLines={1}
              style={[styles.date, { color: palette.textPrimary }]}
              accessibilityLabel={`${tips.startDate}: ${startDate}`}
            >
              {startDate}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.date, { color: palette.textPrimary }]}
              accessibilityLabel={`${tips.endDate}: ${endDate}`}
            >
              {endDate}
            </Text>
          </View>
        </View>
      </Pressable>

      {detailsMounted ? (
        <View
          style={[styles.details, { borderColor: palette.divider }, !expanded && styles.hidden]}
        >
          <BudgetsItemActions budget={budget} onNotice={onNotice} />
          <BudgetsAccordionDetails budget={budget} expanded={expanded} onNotice={onNotice} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderTopWidth: 2,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 10,
    overflow: 'hidden',
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 56,
  },
  summaryBody: { flex: 1, gap: 4 },
  title: { fontFamily: fonts.semiBold, fontSize: 14, lineHeight: 18 },
  dates: { flexDirection: 'row', gap: 12 },
  date: { flex: 1, fontFamily: fonts.medium, fontSize: 14, lineHeight: 18 },
  details: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 4,
    paddingBottom: 12,
  },
  hidden: { display: 'none' },
});
