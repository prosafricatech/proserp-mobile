// Port of live-repo bioProduction/productionUnits/ProductionUnitListItem.tsx: a unit's name (with
// a checkbox for moving it, for those who may edit units), its group's path, the species and
// stages it suits, farm, type, capacity, how full it is, status, the button that opens its
// conditions (UnitEnvironment) and its edit / delete menu. Web's table row becomes a card; the
// batch names web shows in the occupancy chip's tooltip follow the chip.

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, IconButton, Text } from 'react-native-paper';
import type { BioProductionUnit } from '../../../api/modules/bioProduction/types';
import { dictionary, format } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import BioStatusChip from '../shared/BioStatusChip';
import { unitOccupancy } from '../shared/unitOccupancy';
import ProductionUnitItemActions from './ProductionUnitItemActions';
import UnitEnvironment from './UnitEnvironment';

const text = dictionary.bioProduction.productionUnits;

type Props = {
  unit: BioProductionUnit;
  /** Whether the unit is ticked for moving to a group. */
  selected?: boolean;
  /** Ticks or unticks the unit; without it there is no checkbox (no edit permission). */
  onToggle?: () => void;
  onNotice: (message: string) => void;
};

export default function ProductionUnitListItem({
  unit,
  selected = false,
  onToggle,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const { held, max, full, names } = unitOccupancy(unit);
  const [showEnvironment, setShowEnvironment] = useState(false);

  const capacity =
    unit.capacity != null && unit.capacity !== ''
      ? `${Number(unit.capacity).toLocaleString()} ${unit.capacity_unit?.symbol || unit.capacity_unit?.name || ''}`.trim()
      : '';
  const groupPath = unit.unit_group ? (unit.unit_group.path ?? unit.unit_group.name) : '';
  const suitability = (unit.suitability ?? [])
    .map((entry) => `${entry.species}${entry.stages.length ? ` (${entry.stages.join(', ')})` : ''}`)
    .join(' · ');

  // Web: amber when full, blue while it holds a batch, plain when free.
  const occupancyColor = full ? palette.warning : held > 0 ? palette.info : palette.textSecondary;
  const occupancyLabel =
    held === 0
      ? text.occupancy.free
      : max === 1
        ? names
        : format(text.occupancy.holds, { held, max });

  const field = (label: string, value: string) => (
    <View style={styles.field}>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
    </View>
  );

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.titleRow}>
          {onToggle ? (
            <IconButton
              icon={selected ? 'checkbox-marked' : 'checkbox-blank-outline'}
              iconColor={selected ? palette.primary : palette.textSecondary}
              style={styles.button}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={unit.name}
              onPress={onToggle}
            />
          ) : null}
          <Text
            numberOfLines={2}
            accessibilityLabel={`${text.labels.name}: ${unit.name}`}
            style={[styles.name, { color: palette.textPrimary }]}
          >
            {unit.name}
          </Text>
          <BioStatusChip status={unit.status} />
          <IconButton
            icon="heart-pulse"
            style={styles.button}
            accessibilityLabel={text.environment.open}
            onPress={() => setShowEnvironment(true)}
          />
          <ProductionUnitItemActions unit={unit} onNotice={onNotice} />
        </View>

        {groupPath ? (
          <Text
            variant="bodySmall"
            numberOfLines={2}
            accessibilityLabel={`${text.labels.group}: ${groupPath}`}
            style={{ color: palette.textSecondary }}
          >
            {groupPath}
          </Text>
        ) : null}
        {suitability ? (
          <Text
            variant="bodySmall"
            numberOfLines={3}
            accessibilityLabel={`${text.labels.suitability}: ${suitability}`}
            style={{ color: palette.textSecondary }}
          >
            {suitability}
          </Text>
        ) : null}

        <View style={styles.row}>
          {field(text.labels.farm, unit.farm?.name ?? '')}
          {field(text.labels.type, text.types[unit.type])}
          {capacity ? field(text.labels.capacity, capacity) : null}
        </View>

        <View style={styles.occupancy}>
          <Chip
            compact
            mode="outlined"
            style={[
              styles.chip,
              { borderColor: full || held > 0 ? occupancyColor : palette.divider },
            ]}
            textStyle={[styles.chipText, { color: occupancyColor }]}
            accessibilityLabel={`${text.labels.occupancy}: ${occupancyLabel}`}
          >
            {occupancyLabel}
          </Chip>
          {max !== 1 && names ? (
            <Text
              variant="bodySmall"
              numberOfLines={2}
              style={[styles.names, { color: palette.textSecondary }]}
            >
              {names}
            </Text>
          ) : null}
        </View>
      </Card.Content>

      <UnitEnvironment
        unit={unit}
        open={showEnvironment}
        onClose={() => setShowEnvironment(false)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { flex: 1, fontFamily: fonts.semiBold, fontSize: 15 },
  button: { margin: 0, width: 44, height: 44 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 24 },
  field: { gap: 2 },
  occupancy: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chip: { alignSelf: 'flex-start', backgroundColor: 'transparent' },
  chipText: { fontSize: 12 },
  names: { flex: 1 },
});
