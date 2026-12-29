// Port of live-repo projectManagement/projects/profile/deliverables/DeliverablesListItem.jsx: a
// group's deliverables, one expanded at a time. Web also loads the next batch when its inner list
// box is scrolled to the end; on mobile the group sits in the tab's list, so the "Load more"
// button does it.

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import type { Deliverable } from '../../../../../api/modules/projectManagement/types';
import { dictionary, format } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import DeliverableCard from './DeliverableCard';

const t = dictionary.projectManagement.deliverables;

// Web: a list longer than 80 shows 60 deliverables first and 40 more per "Load more".
const LARGE_LIST_THRESHOLD = 80;
const INITIAL_VISIBLE = 60;
const BATCH_SIZE = 40;

type Props = {
  // The group's deliverables after its search (web filteredDeliverables).
  deliverables: Deliverable[];
  onNotice: (message: string) => void;
};

export default function DeliverablesList({ deliverables, onNotice }: Props) {
  const { palette } = useAppTheme();
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);

  // Web starts the window over whenever the (searched) list changes.
  const [windowedList, setWindowedList] = useState(deliverables);
  if (windowedList !== deliverables) {
    setWindowedList(deliverables);
    setVisibleCount(INITIAL_VISIBLE);
  }

  const isLargeList = deliverables.length > LARGE_LIST_THRESHOLD;
  const visibleDeliverables = isLargeList ? deliverables.slice(0, visibleCount) : deliverables;
  const hasMore = isLargeList && visibleCount < deliverables.length;

  const loadMore = () =>
    setVisibleCount((count) => Math.min(count + BATCH_SIZE, deliverables.length));

  const toggle = (id: number) => setExpandedId((current) => (current === id ? null : id));

  if (deliverables.length === 0) {
    return null;
  }

  return (
    <View style={styles.wrap}>
      <Text style={[styles.title, { color: palette.textPrimary }]}>{t.title}</Text>
      {isLargeList ? (
        <Text style={[styles.caption, { color: palette.textSecondary }]}>
          {format(t.showingOf, {
            shown: visibleDeliverables.length,
            total: deliverables.length,
          })}
        </Text>
      ) : null}

      {visibleDeliverables.map((deliverable) => (
        <DeliverableCard
          key={deliverable.id}
          deliverable={deliverable}
          expanded={expandedId === deliverable.id}
          onToggle={() => toggle(deliverable.id)}
          onNotice={onNotice}
        />
      ))}

      {hasMore ? (
        <Button mode="outlined" compact style={styles.loadMore} onPress={loadMore}>
          {t.loadMore}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4, marginBottom: 4 },
  title: { fontFamily: fonts.medium, marginBottom: 4 },
  caption: { fontSize: 12, marginBottom: 4 },
  loadMore: { alignSelf: 'center', marginVertical: 4 },
});
