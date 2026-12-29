// Port of live-repo assets/depreciationRuns/DepreciationRunListItem.tsx (its phone layout): the
// period with the narration under it, the status chip (green when posted) and the actions, then
// the assets count, the total depreciation and who posted the run.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Divider, Text } from 'react-native-paper';
import type { DepreciationRun } from '../../../api/modules/assets/depreciationRuns/services';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import DepreciationRunItemActions from './DepreciationRunItemActions';
import { fmt, periodLabel } from './depreciationRunFormat';
import { FieldRow } from './DepreciationRunParts';

const t = dictionary.assets.depreciationRuns.list;

type Props = {
  run: DepreciationRun;
  onNotice: (message: string) => void;
};

export default function DepreciationRunListItem({ run, onNotice }: Props) {
  const { palette } = useAppTheme();
  const period = periodLabel(run.period_start);
  const posted = run.status === 'posted';
  const statusLabel = (t.status as Record<string, string>)[run.status] ?? run.status;

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <View style={styles.heading}>
            <Text
              accessibilityLabel={`${t.labels.period}: ${period}`}
              style={[styles.period, { color: palette.textPrimary }]}
            >
              {period}
            </Text>
            {run.narration ? (
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {run.narration}
              </Text>
            ) : null}
          </View>
          {/* Web Chip color="success" when posted, "default" otherwise. */}
          <Chip
            compact
            accessibilityLabel={`${t.labels.status}: ${statusLabel}`}
            style={posted ? { backgroundColor: palette.success } : null}
            textStyle={[
              styles.chipText,
              { color: posted ? palette.primaryContrast : palette.textPrimary },
            ]}
          >
            {statusLabel}
          </Chip>
          <DepreciationRunItemActions run={run} onNotice={onNotice} />
        </View>

        <Divider />

        <View style={styles.fields}>
          <FieldRow label={t.labels.assetsCount} value={run.entries_count} />
          <FieldRow
            label={t.labels.totalDepreciation}
            value={fmt(run.total_depreciation)}
            numeric
          />
          <FieldRow label={t.labels.postedBy} value={run.creator?.name} />
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  heading: { flex: 1, minWidth: 0 },
  period: { fontFamily: fonts.semiBold, fontSize: 15 },
  chipText: { fontSize: 12 },
  fields: { gap: 6 },
});
