// Port of live-repo bioProduction/farms/FarmListItem.tsx: a farm's name, location, cost center,
// production units, users and status, with its edit / delete menu. Web's table row becomes a
// card, and the users' names (a tooltip on the count on web) are listed under it.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import type { BioFarm } from '../../../api/modules/bioProduction/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import BioStatusChip from '../shared/BioStatusChip';
import FarmItemActions from './FarmItemActions';

const text = dictionary.bioProduction.farms;

type Props = { farm: BioFarm; onNotice: (message: string) => void };

export default function FarmListItem({ farm, onNotice }: Props) {
  const { palette } = useAppTheme();
  const users = farm.users ?? [];

  const field = (label: string, value?: string | number | null) => (
    <View style={styles.field}>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={{ color: palette.textPrimary }}>{value ?? ''}</Text>
    </View>
  );

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.titleRow}>
          <Text
            numberOfLines={2}
            accessibilityLabel={`${text.labels.name}: ${farm.name}`}
            style={[styles.name, { color: palette.textPrimary }]}
          >
            {farm.name}
          </Text>
          <BioStatusChip status={farm.status} />
          <FarmItemActions farm={farm} onNotice={onNotice} />
        </View>

        {farm.address ? field(text.labels.address, farm.address) : null}
        {farm.cost_center?.name ? field(text.labels.costCenter, farm.cost_center.name) : null}

        <View style={styles.row}>
          {field(text.labels.productionUnits, farm.production_units_count ?? 0)}
          {field(text.labels.users, users.length)}
        </View>
        {users.length ? (
          <Text variant="bodySmall" numberOfLines={3} style={{ color: palette.textSecondary }}>
            {users.map((user) => user.name).join(', ')}
          </Text>
        ) : null}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontFamily: fonts.semiBold, fontSize: 15 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 24 },
  field: { gap: 2 },
});
