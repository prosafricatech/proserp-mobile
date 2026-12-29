// Port of live-repo bioProduction/measurementParameters/ParameterListItem.tsx: a parameter's
// name and unit, the kinds of unit it is measured on, its watch (amber) and critical (red)
// ranges and its status, with its edit / delete menu. Web's table row becomes a card.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Text } from 'react-native-paper';
import type { BioMeasurementParameter } from '../../../api/modules/bioProduction/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import BioStatusChip from '../shared/BioStatusChip';
import ParameterItemActions from './ParameterItemActions';
import { rangeText } from './rangeText';

const text = dictionary.bioProduction.measurementParameters;
const types = dictionary.bioProduction.productionUnits.types;

type Props = { parameter: BioMeasurementParameter; onNotice: (message: string) => void };

export default function ParameterListItem({ parameter, onNotice }: Props) {
  const { palette } = useAppTheme();

  const range = (label: string, value: string, color: string) => (
    <View style={styles.range} accessibilityLabel={`${label}: ${value}`}>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={{ color }}>{value}</Text>
    </View>
  );

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.titleRow}>
          <Text
            numberOfLines={2}
            accessibilityLabel={`${text.labels.name}: ${parameter.name}`}
            style={[styles.name, { color: palette.textPrimary }]}
          >
            {parameter.name}
            {parameter.unit_label ? (
              <Text style={[styles.unit, { color: palette.textSecondary }]}>
                {` · ${parameter.unit_label}`}
              </Text>
            ) : null}
          </Text>
          <BioStatusChip status={parameter.status} />
          <ParameterItemActions parameter={parameter} onNotice={onNotice} />
        </View>

        <View style={styles.types} accessibilityLabel={text.labels.types}>
          {parameter.unit_types?.length ? (
            parameter.unit_types.map((type) => (
              <Chip key={type} compact mode="outlined" style={styles.typeChip}>
                {types[type] ?? type}
              </Chip>
            ))
          ) : (
            <Text style={{ color: palette.textSecondary }}>{text.allTypes}</Text>
          )}
        </View>

        <View style={styles.ranges}>
          {range(
            text.labels.watch,
            rangeText(parameter.watch_min, parameter.watch_max),
            palette.warning
          )}
          {range(
            text.labels.critical,
            rangeText(parameter.critical_min, parameter.critical_max),
            palette.error
          )}
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontFamily: fonts.semiBold, fontSize: 15 },
  unit: { fontFamily: fonts.regular, fontSize: 13 },
  types: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  typeChip: { backgroundColor: 'transparent' },
  ranges: { flexDirection: 'row', flexWrap: 'wrap', gap: 24 },
  range: { minWidth: 110 },
});
