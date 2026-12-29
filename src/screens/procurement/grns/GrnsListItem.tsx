import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import type { StoreGrn } from '../../../api/modules/procurement/grns/services';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import GrnsListItemAction from './GrnsListItemAction';

const tips = dictionary.tooltips;

// Port of live-repo procurement/grns/GrnsListItem.jsx.
export default function GrnsListItem({ grn }: { grn: StoreGrn }) {
  const { palette } = useAppTheme();
  const costCenters = (grn.cost_centers ?? []).map((costCenter) => costCenter.name).join(', ');

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <View style={styles.body}>
        <View style={styles.row}>
          <Text
            style={[styles.date, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.date}: ${readableDate(grn.date_received)}`}
          >
            {readableDate(grn.date_received)}
          </Text>
          <Text
            style={[styles.number, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.grnNo}: ${grn.grnNo}`}
          >
            {grn.grnNo}
          </Text>
        </View>
        {grn.reference ? (
          <Text
            style={{ color: palette.textSecondary }}
            accessibilityLabel={`${tips.reference}: ${grn.reference}`}
          >
            {grn.reference}
          </Text>
        ) : null}
        <Chip compact style={styles.chip} accessibilityLabel={`${tips.costCenter}: ${costCenters}`}>
          {costCenters}
        </Chip>
      </View>
      <GrnsListItemAction grn={grn} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 10,
    paddingLeft: 12,
    paddingVertical: 8,
  },
  body: { flex: 1, gap: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  date: { fontFamily: fonts.semiBold, fontSize: 14 },
  number: { fontFamily: fonts.medium },
  chip: { alignSelf: 'flex-start' },
});
