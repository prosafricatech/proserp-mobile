// Port of live-repo projectManagement/projects/profile/budgets/BudgetsListItem.jsx: the project's
// Budgets tab — its budgets (GET /budgets?id&cost_center_id) with a search and the add button
// (Budgets:Create). Rendered in the screen tree, so it reads the project here and hands it to the
// budget forms and details, which open in Portals (web reads useProjectProfile() in them).
// Deviation: web lists only the first page the profile loads and filters it by name on the
// device; mobile pages through the project's budgets and searches them on the server (keyword).

import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Portal, Snackbar, Text } from 'react-native-paper';
import {
  budgetsApi,
  type BudgetListRow,
} from '../../../../../api/modules/accounts/budgets/services';
import { useAuth } from '../../../../../auth/AuthProvider';
import ProsRqList from '../../../../../components/list/ProsRqList';
import type { ProsRqPageRequest } from '../../../../../components/list/ProsRqList/types';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../dashboard/format';
import { projectKeys } from '../../../projectQueries';
import { useProjectProfile } from '../ProjectProfileProvider';
import BudgetsAccordionDetails from './BudgetsAccordionDetails';
import BudgetsActionTail from './BudgetsActionTail';
import type { BudgetProject } from './BudgetsForm';
import BudgetsItemActions from './BudgetsItemActions';

const t = dictionary.accountsExtra.budgets;
const tips = dictionary.tooltips;

type Filters = Record<string, never>;
const emptyFilters: Filters = {};

export type ProjectBudgetsProps = Record<string, never>;

export default function ProjectBudgets(props: ProjectBudgetsProps) {
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const { project, projectId } = useProjectProfile();
  const costCenterId = project.cost_center?.id;
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [notice, setNotice] = useState('');

  const budgetProject = useMemo<BudgetProject>(
    () => ({ id: projectId, cost_center: costCenterId ? { id: costCenterId } : null }),
    [projectId, costCenterId]
  );

  // Web showProjectBudgets({ id, cost_center_id }).
  const fetchPage = useCallback(
    ({ page, limit, keyword }: ProsRqPageRequest<Filters>) =>
      budgetsApi.list({ id: projectId, cost_center_id: costCenterId, page, limit, keyword }),
    [projectId, costCenterId]
  );

  return (
    <>
      <ProsRqList<BudgetListRow, Filters>
        title=""
        queryKey={projectKeys.projectBudgets(organizationId, projectId, costCenterId)}
        fetchPage={fetchPage}
        filters={filters}
        emptyFilters={emptyFilters}
        onFiltersChange={setFilters}
        renderItem={(budget) => (
          <ProjectBudgetCard budget={budget} project={budgetProject} onNotice={setNotice} />
        )}
        keyExtractor={(budget) => String(budget.id)}
        pageSize={10}
        actionTail={<BudgetsActionTail project={budgetProject} onNotice={setNotice} />}
        // Web shows "No budgets found." both when the project has none and when the name
        // filter matches none.
        emptyMessage={t.noBudgets}
      />
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}

type CardProps = {
  budget: BudgetListRow;
  project: BudgetProject;
  onNotice: (message: string) => void;
};

// One budget of the tab (web accordion → expandable card): its name and period, expanding into
// its actions and details.
function ProjectBudgetCard({ budget, project, onNotice }: CardProps) {
  const { palette } = useAppTheme();
  const [expanded, setExpanded] = useState(false);
  // Web keeps the accordion details mounted, so the expense filter survives a collapse; mount
  // them on first expand and hide them while collapsed.
  const [detailsMounted, setDetailsMounted] = useState(false);
  const startDate = readableDate(budget.start_date, false);
  const endDate = readableDate(budget.end_date, false);

  const toggle = () => {
    setDetailsMounted(true);
    setExpanded((value) => !value);
  };

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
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
          <BudgetsItemActions budget={budget} project={project} onNotice={onNotice} />
          <BudgetsAccordionDetails
            budget={budget}
            expanded={expanded}
            projectId={project.id}
            onNotice={onNotice}
          />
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
