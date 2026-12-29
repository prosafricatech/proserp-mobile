// Port of live-repo bioProduction/unitGroups/UnitGroupListItem.tsx: a group in its farm's tree
// (indented by depth, "↳" for a group inside another, its full path under the name), its farm,
// how many units and groups it holds, and its status, with its edit / delete menu. Web's table
// row becomes a card.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import type { BioUnitGroup } from '../../../api/modules/bioProduction/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import BioStatusChip from '../shared/BioStatusChip';
import UnitGroupItemActions from './UnitGroupItemActions';

const text = dictionary.bioProduction.unitGroups;

// Web indents each level by 2.5 spacing units (20px).
const INDENT = 16;

type Props = { group: BioUnitGroup; onNotice: (message: string) => void };

export default function UnitGroupListItem({ group, onNotice }: Props) {
  const { palette } = useAppTheme();
  const indent = { paddingLeft: (group.depth ?? 0) * INDENT };

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.titleRow}>
          <View style={[styles.flex, indent]} accessibilityLabel={group.path}>
            <Text numberOfLines={2} style={[styles.name, { color: palette.textPrimary }]}>
              {group.depth > 0 ? '↳ ' : ''}
              {group.name}
              {group.code ? ` (${group.code})` : ''}
            </Text>
            {group.depth > 0 ? (
              <Text variant="bodySmall" numberOfLines={2} style={{ color: palette.textSecondary }}>
                {group.path}
              </Text>
            ) : null}
          </View>
          <BioStatusChip status={group.status} />
          <UnitGroupItemActions group={group} onNotice={onNotice} />
        </View>

        {group.farm?.name ? (
          <View accessibilityLabel={`${text.labels.farm}: ${group.farm.name}`}>
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {text.labels.farm}
            </Text>
            <Text style={{ color: palette.textPrimary }}>{group.farm.name}</Text>
          </View>
        ) : null}

        <View style={styles.counts}>
          <Text accessibilityLabel={text.labels.units} style={{ color: palette.textPrimary }}>
            {`${(group.units_count ?? 0).toLocaleString('en-US')} ${text.labels.unitsShort}`}
          </Text>
          <Text accessibilityLabel={text.labels.groups} style={{ color: palette.textPrimary }}>
            {`${(group.children_count ?? 0).toLocaleString('en-US')} ${text.labels.groupsShort}`}
          </Text>
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  name: { fontFamily: fonts.semiBold, fontSize: 15 },
  counts: { flexDirection: 'row', flexWrap: 'wrap', gap: 24 },
});
