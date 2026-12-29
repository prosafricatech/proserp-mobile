// Port of live-repo fuelStation/shifts/SalesShiftsListItem.jsx: a shift's start, end (bold), shift
// team (named from the station's teams), number (bold) and status chip (success colour when
// closed, primary otherwise), with its actions. Web's tooltips are the accessibility labels.
// Web shows the status as the server sends it; the known ones are translated here.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Text } from 'react-native-paper';
import type { FuelStation, SalesShift } from '../../../api/modules/fuelStations/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import SalesShiftsItemActions from './SalesShiftsItemActions';

const tips = dictionary.tooltips;
const statuses: Record<string, string> = dictionary.fuelStations.shiftDocument.list.statuses;

type Props = {
  shift: SalesShift;
  station: FuelStation;
  onNotice: (message: string) => void;
};

export default function SalesShiftsListItem({ shift, station, onNotice }: Props) {
  const { palette } = useAppTheme();
  const start = readableDate(shift.shift_start, true);
  const end = readableDate(shift.shift_end, true);
  const team = station.shifts?.find((item) => item.id === shift.sales_outlet_shift_id)?.name ?? '';
  const status = statuses[shift.status] ?? shift.status;

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <View style={styles.facts}>
            <Text
              accessibilityLabel={`${tips.shiftNo}: ${shift.shiftNo}`}
              style={[styles.bold, { color: palette.textPrimary }]}
            >
              {shift.shiftNo}
            </Text>
            {team ? (
              <Text
                accessibilityLabel={`${tips.shiftTeam}: ${team}`}
                style={{ color: palette.textSecondary }}
              >
                {team}
              </Text>
            ) : null}
          </View>
          <Chip
            compact
            accessibilityLabel={`${tips.status}: ${status}`}
            style={{
              backgroundColor: shift.status === 'closed' ? palette.success : palette.primary,
            }}
            textStyle={[styles.chipText, { color: palette.primaryContrast }]}
          >
            {status}
          </Chip>
          <SalesShiftsItemActions shift={shift} station={station} onNotice={onNotice} />
        </View>
        <View style={styles.dates}>
          <Text
            accessibilityLabel={`${tips.shiftStart}: ${start}`}
            style={{ color: palette.textPrimary }}
          >
            {start}
          </Text>
          <Text
            accessibilityLabel={`${tips.shiftEnd}: ${end}`}
            style={[styles.bold, { color: palette.textPrimary }]}
          >
            {end}
          </Text>
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  facts: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 },
  dates: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 },
  bold: { fontFamily: fonts.bold },
  chipText: { fontSize: 12 },
});
