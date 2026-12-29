// Port of live-repo bioProduction/rounds/RoundListItem.tsx: one daily record in the list (record
// number and date, farm, what it holds with its payment and input type, who recorded it). Web's
// grid row becomes a card; tapping it opens the record (RoundView), as clicking the row does on
// web. The row's menu, the edit form and the delete live in RoundItemActions.

import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import type { BioFarm, RoundRecord } from '../../../api/modules/bioProduction/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { stamp } from '../shared/dateTime';
import { useBioAccess } from '../shared/useBioAccess';
import RoundItemActions from './RoundItemActions';
import { roundSummary } from './roundFormat';
import RoundView from './RoundView';

const text = dictionary.bioProduction.rounds;
const inputTypes = dictionary.bioProduction.batches.inputTypes;

type Props = {
  record: RoundRecord;
  /** The page's farm: the edit forms are entered against it. */
  farm: BioFarm;
  onNotice: (message: string) => void;
};

export default function RoundListItem({ record, farm, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { finance } = useBioAccess();
  const [viewing, setViewing] = useState(false);

  // Someone who may not see money reads a cost record without its amount.
  const summary = roundSummary(
    record,
    record.kind === 'cost' && !finance ? text.summary.costPlain : text.summary[record.kind]
  );

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${text.messages.view}: ${record.recordNo}`}
        onPress={() => setViewing(true)}
        style={({ pressed }) => [
          styles.card,
          {
            backgroundColor: palette.paper,
            borderColor: palette.divider,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <View style={styles.titleRow}>
          <View style={styles.flex}>
            <Text
              numberOfLines={1}
              accessibilityLabel={`${text.labels.recordNo}: ${record.recordNo}`}
              style={[styles.recordNo, { color: palette.textPrimary }]}
            >
              {record.recordNo}
            </Text>
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {stamp(record.record_date)}
            </Text>
          </View>
          <RoundItemActions
            record={record}
            farm={farm}
            onView={() => setViewing(true)}
            onNotice={onNotice}
          />
        </View>

        {record.farm?.name ? (
          <Text
            numberOfLines={1}
            accessibilityLabel={`${text.labels.farm}: ${record.farm.name}`}
            style={{ color: palette.textPrimary }}
          >
            {record.farm.name}
          </Text>
        ) : null}

        <Text
          accessibilityLabel={`${text.labels.summary}: ${summary}`}
          style={{ color: palette.textPrimary }}
        >
          {summary}
        </Text>

        {record.paymentNo || record.input_type ? (
          <View style={styles.chips}>
            {record.paymentNo ? (
              <Chip
                compact
                mode="outlined"
                style={[styles.chip, { borderColor: palette.success }]}
                textStyle={{ color: palette.success }}
              >
                {`${text.labels.payment}: ${record.paymentNo}`}
              </Chip>
            ) : null}
            {record.input_type ? (
              <Chip compact mode="outlined" style={styles.chip}>
                {inputTypes[record.input_type]}
              </Chip>
            ) : null}
          </View>
        ) : null}

        {record.creator?.name ? (
          <Text
            numberOfLines={1}
            accessibilityLabel={`${text.labels.creator}: ${record.creator.name}`}
            style={{ color: palette.textSecondary }}
          >
            {record.creator.name}
          </Text>
        ) : null}
      </Pressable>

      {viewing ? <RoundView recordId={record.id} onClose={() => setViewing(false)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 10,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 6,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  recordNo: { fontFamily: fonts.semiBold, fontSize: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { backgroundColor: 'transparent' },
});
