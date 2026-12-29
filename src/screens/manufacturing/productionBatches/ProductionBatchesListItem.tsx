// Port of live-repo production/batches/ProductionBatchesListItem.jsx: a batch's number (bold),
// start and end dates (the end once set), status chip (success colour when closed, primary
// otherwise) and its actions. Web's tooltips are the accessibility labels. Web shows the status
// as the server sends it; the known ones are translated here.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Text } from 'react-native-paper';
import type { ProductionBatch, WorkCenter } from '../../../api/modules/manufacturing/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import ProductionBatchesItemActions from './ProductionBatchesItemActions';

const tips = dictionary.tooltips;
const statuses: Record<string, string> = dictionary.manufacturing.batchDocument.statuses;

type Props = {
  batch: ProductionBatch;
  /** The page's work center, for the edit form. */
  workCenter: WorkCenter;
  onNotice: (message: string) => void;
};

export default function ProductionBatchesListItem({ batch, workCenter, onNotice }: Props) {
  const { palette } = useAppTheme();
  const start = readableDate(batch.start_date, true);
  const end = batch.end_date ? readableDate(batch.end_date, true) : '';
  const status = statuses[batch.status] ?? batch.status;

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <Text
            accessibilityLabel={`${tips.batchNo}: ${batch.batchNo}`}
            style={[styles.batchNo, { color: palette.textPrimary }]}
          >
            {batch.batchNo}
          </Text>
          <Chip
            compact
            accessibilityLabel={`${tips.status}: ${status}`}
            style={{
              backgroundColor: batch.status === 'closed' ? palette.success : palette.primary,
            }}
            textStyle={[styles.chipText, { color: palette.primaryContrast }]}
          >
            {status}
          </Chip>
          <ProductionBatchesItemActions batch={batch} workCenter={workCenter} onNotice={onNotice} />
        </View>
        <View style={styles.dates}>
          <Text
            accessibilityLabel={`${tips.startDate}: ${start}`}
            style={{ color: palette.textPrimary }}
          >
            {start}
          </Text>
          {end ? (
            <Text
              accessibilityLabel={`${tips.endDate}: ${end}`}
              style={{ color: palette.textPrimary }}
            >
              {end}
            </Text>
          ) : null}
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  batchNo: { flex: 1, fontFamily: fonts.bold },
  dates: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 },
  chipText: { fontSize: 12 },
});
