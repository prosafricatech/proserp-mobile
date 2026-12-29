import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Text } from 'react-native-paper';
import type { InventoryConsumptionRow } from '../../../api/modules/procurement/inventoryConsumptions/services';
import type { Store } from '../../../api/modules/procurement/stores/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import InventoryConsumptionItemActions from './InventoryConsumptionItemActions';

const tips = dictionary.tooltips;

// Port of live-repo procurement/inventoryConsumptions/InventoryConsumptionListItem.jsx.
export default function InventoryConsumptionListItem({
  inventoryConsumption,
  consumptionTab = false,
  activeStore = null,
}: {
  inventoryConsumption: InventoryConsumptionRow;
  consumptionTab?: boolean;
  activeStore?: Store | null;
}) {
  const { palette } = useAppTheme();
  const date = readableDate(inventoryConsumption.consumption_date);

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text
              accessibilityLabel={`${tips.consumptionNo2}: ${inventoryConsumption.consumptionNo}`}
              style={[styles.number, { color: palette.textPrimary }]}
            >
              {inventoryConsumption.consumptionNo}
            </Text>
            <Text
              accessibilityLabel={`${tips.consumptionDate}: ${date}`}
              variant="bodySmall"
              style={{ color: palette.textSecondary }}
            >
              {date}
            </Text>
          </View>
          <InventoryConsumptionItemActions
            inventoryConsumption={inventoryConsumption}
            consumptionTab={consumptionTab}
            activeStore={activeStore}
          />
        </View>
        {inventoryConsumption.cost_center?.name ? (
          <Chip
            compact
            mode="outlined"
            accessibilityLabel={`${tips.costCenter}: ${inventoryConsumption.cost_center.name}`}
            style={styles.chip}
          >
            {inventoryConsumption.cost_center.name}
          </Chip>
        ) : null}
        {inventoryConsumption.narration ? (
          <Text
            accessibilityLabel={`${tips.description}: ${inventoryConsumption.narration}`}
            style={{ color: palette.textPrimary }}
          >
            {inventoryConsumption.narration}
          </Text>
        ) : null}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 12, marginVertical: 5 },
  content: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  number: { fontFamily: fonts.semiBold },
  chip: { alignSelf: 'flex-start' },
});
