// Port of the deliverable accordion of live-repo projectManagement/projects/profile/deliverables/
// DeliverablesListItem.jsx (web accordion → expandable card): description and code, quantity,
// and with a contract rate the rate and the amount in the deliverable's currency.

import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Button, Chip, Icon, Text } from 'react-native-paper';
import { deliverablesApi } from '../../../../../api/modules/projectManagement/deliverables/services';
import type { Deliverable } from '../../../../../api/modules/projectManagement/types';
import { useAuth } from '../../../../../auth/AuthProvider';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../projectQueries';
import { formatAmount } from '../budgets/budgetAmounts';
import DeliverablesItemActions from './DeliverablesItemActions';
import DeliverableSummary from './tab/DeliverableSummary';
import DeliverableTasks from './tab/DeliverableTasks';

const t = dictionary.projectManagement.deliverables;
const tips = dictionary.tooltips;

type DetailsTab = 'summary' | 'tasks';
const DETAILS_TABS: DetailsTab[] = ['summary', 'tasks'];

// The expanded deliverable: web's Summary and Tasks tabs over GET /project-deliverables/{id}.
// Mounted only while expanded, so it opens on Summary each time (web resets tabIndex to 0).
function DeliverableDetailsPanel({ deliverableId }: { deliverableId: number }) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const [tab, setTab] = useState<DetailsTab>('summary');

  // Web keys this by the row's index (['deliverableDetails', expandedIndex]), so two lists could
  // share a cache entry; mobile keys it by the deliverable's id.
  const detailsQuery = useQuery({
    queryKey: projectKeys.deliverables.detail(authOrganization?.organization.id, deliverableId),
    queryFn: () => deliverablesApi.details(deliverableId),
  });

  return (
    <View style={[styles.details, { borderColor: palette.divider }]}>
      <View style={styles.tabs} accessibilityRole="tablist">
        {DETAILS_TABS.map((key) => {
          const selected = tab === key;
          return (
            <Chip
              key={key}
              compact
              selected={selected}
              showSelectedCheck={false}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => setTab(key)}
              style={selected ? { backgroundColor: palette.primary } : null}
              textStyle={selected ? { color: palette.primaryContrast } : null}
            >
              {key === 'summary' ? t.summary : t.tasks}
            </Chip>
          );
        })}
      </View>

      {detailsQuery.isLoading ? (
        <ActivityIndicator style={styles.loading} />
      ) : detailsQuery.isError && !detailsQuery.data ? (
        <View style={styles.errorBox}>
          <Text style={{ color: palette.textSecondary }}>{t.mobile.detailsLoadFailed}</Text>
          <Button compact onPress={() => void detailsQuery.refetch()}>
            {dictionary.shell.retry}
          </Button>
        </View>
      ) : tab === 'summary' ? (
        <DeliverableSummary deliverableDetails={detailsQuery.data} />
      ) : (
        <DeliverableTasks deliverableDetails={detailsQuery.data} />
      )}
    </View>
  );
}

type Props = {
  deliverable: Deliverable;
  expanded: boolean;
  onToggle: () => void;
  onNotice: (message: string) => void;
};

export default function DeliverableCard({ deliverable, expanded, onToggle, onNotice }: Props) {
  const { palette } = useAppTheme();
  const quantity = [
    deliverable.quantity?.toLocaleString('en-US'),
    deliverable.measurement_unit?.symbol,
  ]
    .filter(Boolean)
    .join(' ');
  // Web renders the rate and amount only for a non-zero contract rate.
  const hasContractRate = !!deliverable.contract_rate;
  const contractRate = deliverable.contract_rate?.toLocaleString('en-US') ?? '';
  const amount = formatAmount(
    (deliverable.quantity || 0) * (deliverable.contract_rate || 0),
    deliverable.currency?.code
  );

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityHint={expanded ? t.mobile.collapseDeliverable : t.mobile.expandDeliverable}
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
            accessibilityLabel={`${tips.description}: ${deliverable.description}`}
          >
            {deliverable.description}
          </Text>
          {deliverable.code ? (
            <Text
              style={[styles.secondary, { color: palette.textSecondary }]}
              accessibilityLabel={`${tips.code}: ${deliverable.code}`}
            >
              {deliverable.code}
            </Text>
          ) : null}
          <View style={styles.figures}>
            {quantity ? (
              <Text
                style={[styles.figure, { color: palette.textPrimary }]}
                accessibilityLabel={`${tips.quantity}: ${quantity}`}
              >
                {quantity}
              </Text>
            ) : null}
            {hasContractRate ? (
              <Text
                style={[styles.figure, { color: palette.textPrimary }]}
                accessibilityLabel={`${tips.contractRate}: ${contractRate}`}
              >
                {contractRate}
              </Text>
            ) : null}
            {hasContractRate ? (
              <Text
                style={[styles.figure, styles.amount, { color: palette.textPrimary }]}
                accessibilityLabel={`${tips.amount}: ${amount}`}
              >
                {amount}
              </Text>
            ) : null}
          </View>
        </View>
        <DeliverablesItemActions deliverable={deliverable} onNotice={onNotice} />
      </Pressable>

      {expanded ? <DeliverableDetailsPanel deliverableId={deliverable.id} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderTopWidth: 2,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 8,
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
  summaryBody: { flex: 1, gap: 4, paddingTop: 1 },
  title: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19 },
  secondary: { fontSize: 13 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 2 },
  figure: { fontSize: 13 },
  amount: { fontFamily: fonts.semiBold },
  details: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  tabs: { flexDirection: 'row', gap: 8 },
  loading: { marginVertical: 16 },
  errorBox: { alignItems: 'center', gap: 8, paddingVertical: 12 },
});
