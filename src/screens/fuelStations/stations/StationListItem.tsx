// Port of live-repo fuelStation/Stations/StationListItem.tsx: a station's name and address, how
// many fuel pumps, tanks (the different tanks its pumps draw from) and users it has, and its
// actions. Web's count badges (MUI Badge) hide a zero, and so do these.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Badge, Card, Icon, Text } from 'react-native-paper';
import type { FuelStation } from '../../../api/modules/fuelStations/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import StationItemActions from './StationItemActions';

const tips = dictionary.tooltips;

export default function StationListItem({ station }: { station: FuelStation }) {
  const { palette } = useAppTheme();

  const pumps = station.fuel_pumps ?? [];
  const tankCount = new Set(pumps.map((pump) => pump.tank_id).filter(Boolean)).size;
  const counts = [
    { key: 'pumps', icon: 'gas-station', label: tips.fuelPumps, value: pumps.length },
    { key: 'tanks', icon: 'propane-tank', label: tips.tanks, value: tankCount },
    { key: 'users', icon: 'account-group', label: tips.users, value: station.users?.length ?? 0 },
  ];

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text
              numberOfLines={1}
              accessibilityLabel={`${tips.stationName}: ${station.name}`}
              style={[styles.name, { color: palette.textPrimary }]}
            >
              {station.name}
            </Text>
            {station.address ? (
              <Text
                variant="bodySmall"
                numberOfLines={1}
                accessibilityLabel={`${tips.address}: ${station.address}`}
                style={{ color: palette.textSecondary }}
              >
                {station.address}
              </Text>
            ) : null}
          </View>
          <StationItemActions station={station} />
        </View>

        <View style={styles.counts}>
          {counts.map((count) => (
            <View
              key={count.key}
              accessible
              accessibilityLabel={`${count.label}: ${count.value}`}
              style={styles.count}
            >
              <Icon source={count.icon} size={22} color={palette.textSecondary} />
              <Badge
                visible={count.value > 0}
                size={18}
                style={[
                  styles.badge,
                  { backgroundColor: palette.primary, borderColor: palette.paper },
                ]}
              >
                {count.value}
              </Badge>
            </View>
          ))}
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  name: { fontFamily: fonts.semiBold, fontSize: 15 },
  counts: { flexDirection: 'row', gap: 28, paddingLeft: 4, paddingTop: 4 },
  count: { paddingRight: 8 },
  badge: {
    position: 'absolute',
    top: -8,
    right: -6,
    borderWidth: 2,
    color: '#FFFFFF',
    fontFamily: fonts.semiBold,
  },
});
