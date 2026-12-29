// Port of live-repo fuelStation/dippings/DippingsListItem.tsx: a dipping's date and time, its
// number (bold) and remarks, and its actions.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import type { Dipping } from '../../../api/modules/fuelStations/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import DippingItemActions from './DippingItemActions';

const tips = dictionary.tooltips;

export default function DippingListItem({ dipping }: { dipping: Dipping }) {
  const { palette } = useAppTheme();
  const asAt = readableDate(dipping.as_at, true);
  const dippingNo = String(dipping.dipping_no ?? '');

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <View style={styles.facts}>
            <Text
              accessibilityLabel={`${tips.asAt}: ${asAt}`}
              style={{ color: palette.textPrimary }}
            >
              {asAt}
            </Text>
            <Text
              accessibilityLabel={`${tips.dippingNo}: ${dippingNo}`}
              style={[styles.number, { color: palette.textPrimary }]}
            >
              {dippingNo}
            </Text>
          </View>
          <DippingItemActions dipping={dipping} />
        </View>
        {dipping.remarks ? (
          <Text
            accessibilityLabel={`${tips.remarks}: ${dipping.remarks}`}
            style={{ color: palette.textSecondary }}
          >
            {dipping.remarks}
          </Text>
        ) : null}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  facts: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16 },
  number: { fontFamily: fonts.bold },
});
