// Port of the DeliverableGroupsAccordion of live-repo projectManagement/projects/profile/
// deliverables/DeliverableGroupsListItem.jsx (web accordion → expandable card): the group's name,
// code, description and contract sum with its actions; expanded, its own search, the add buttons,
// its deliverables and its sub-groups (each one a card like this).

import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, Searchbar, Text } from 'react-native-paper';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { formatAmount } from '../budgets/budgetAmounts';
import DeliverableGroupActionTail from './DeliverableGroupActionTail';
import DeliverableGroupItemActions from './DeliverableGroupItemActions';
import DeliverablesList from './DeliverablesList';
import {
  filterChildNodes,
  filterDeliverables,
  normalizeQuery,
  type GroupNode,
} from './deliverableTree';

const t = dictionary.projectManagement.deliverables;
const tips = dictionary.tooltips;
const common = dictionary.masters.common;

type Props = {
  node: GroupNode;
  expanded: boolean;
  onToggle: () => void;
  // The base currency's code: the group's contract sum is shown in it.
  baseCurrencyCode?: string;
  onNotice: (message: string) => void;
};

export default function DeliverableGroupCard({
  node,
  expanded,
  onToggle,
  baseCurrencyCode,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { group } = node;
  // Web childExpanded is keyed by the sub-group's index in the searched list, so a search can
  // hand the expansion to another sub-group; mobile keys it by the sub-group's id.
  const [childExpanded, setChildExpanded] = useState<Record<number, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const query = normalizeQuery(searchQuery);

  const filteredDeliverables = useMemo(
    () => filterDeliverables(node.deliverables, query),
    [node.deliverables, query]
  );
  const filteredChildren = useMemo(
    () => filterChildNodes(node.children, query),
    [node.children, query]
  );

  const toggleChild = (childId: number) =>
    setChildExpanded((current) => ({ ...current, [childId]: !current[childId] }));

  // Web: `group?.contract_sum?.toLocaleString(…)` shows nothing without a contract sum.
  const contractSum =
    group.contract_sum === null || group.contract_sum === undefined
      ? null
      : formatAmount(group.contract_sum, baseCurrencyCode);

  // Deviation: while a search above hides some of a group's contents, web gates "Delete", "New
  // Deliverable Group" and "Add Deliverable" on what is left visible; mobile reads the group's
  // real contents, so a non-empty group never offers Delete and a group never mixes sub-groups
  // with deliverables. The search box still follows what is shown, like web.
  const showsContents = node.children.length > 0 || node.deliverables.length > 0;

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityHint={expanded ? t.mobile.collapseGroup : t.mobile.expandGroup}
        onPress={onToggle}
        style={styles.summary}
      >
        <Icon
          source={expanded ? 'minus-box-outline' : 'plus-box-outline'}
          size={22}
          color={expanded ? palette.primary : palette.textSecondary}
        />
        <View style={styles.summaryBody}>
          <Text
            style={[styles.title, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.groupName}: ${group.name}`}
          >
            {group.name}
          </Text>
          {group.code ? (
            <Text
              style={[styles.secondary, { color: palette.textSecondary }]}
              accessibilityLabel={`${tips.code}: ${group.code}`}
            >
              {group.code}
            </Text>
          ) : null}
          {group.description ? (
            <Text
              style={[styles.secondary, { color: palette.textSecondary }]}
              accessibilityLabel={`${tips.description}: ${group.description}`}
            >
              {group.description}
            </Text>
          ) : null}
          {contractSum ? (
            <Text
              style={[styles.amount, { color: palette.textPrimary }]}
              accessibilityLabel={`${tips.amount}: ${contractSum}`}
            >
              {contractSum}
            </Text>
          ) : null}
        </View>
        <DeliverableGroupItemActions group={group} onNotice={onNotice} />
      </Pressable>

      {/* Web renders the details only while expanded, so a collapsed group's sub-groups forget
          their search and expansion. */}
      {expanded ? (
        <View style={[styles.details, { borderColor: palette.divider }]}>
          <View style={styles.toolbar}>
            {showsContents ? (
              <Searchbar
                placeholder={common.search}
                value={searchQuery}
                onChangeText={setSearchQuery}
                style={[styles.search, { backgroundColor: palette.background }]}
              />
            ) : (
              <View style={styles.flex} />
            )}
            {/* A group holds sub-groups or deliverables: a new sub-group only without
                deliverables, a deliverable only without sub-groups. */}
            {!group.deliverables?.length ? (
              <DeliverableGroupActionTail parentGroup={group} onNotice={onNotice} />
            ) : null}
            {!group.children?.length ? (
              <DeliverableGroupItemActions group={group} isAccDetails onNotice={onNotice} />
            ) : null}
          </View>

          <DeliverablesList deliverables={filteredDeliverables} onNotice={onNotice} />

          {filteredChildren.map((child) => (
            <DeliverableGroupCard
              key={child.group.id}
              node={child}
              expanded={childExpanded[child.group.id] === true}
              onToggle={() => toggleChild(child.group.id)}
              baseCurrencyCode={baseCurrencyCode}
              onNotice={onNotice}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    borderRadius: 12,
    borderTopWidth: 2,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 10,
    overflow: 'hidden',
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingLeft: 12,
    paddingVertical: 10,
    minHeight: 56,
  },
  summaryBody: { flex: 1, gap: 3, paddingTop: 1 },
  title: { fontFamily: fonts.semiBold, fontSize: 14, lineHeight: 19 },
  secondary: { fontSize: 13 },
  amount: { fontFamily: fonts.medium, fontSize: 14 },
  details: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 4,
    gap: 8,
  },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  search: { flex: 1 },
});
