import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import type { LowStockThreshold } from '../../../../../api/modules/procurement/stores/lowStockThresholds/services';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import type { NoticeState } from '../../shared/Notice';
import LowStockThresholdItemAction from './LowStockThresholdItemAction';

const tooltips = dictionary.tooltips;

// Port of live-repo lowStockThresholds/LowStockThresholdListItem.jsx: product, cost centers
// (or "-") and the threshold.
export default function LowStockThresholdListItem({
  lowStockAlert,
  onNotice,
}: {
  lowStockAlert: LowStockThreshold;
  onNotice: (notice: NoticeState) => void;
}) {
  const { palette } = useAppTheme();
  const costCenters = lowStockAlert.cost_centers ?? [];

  return (
    <View style={[styles.row, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <View style={styles.body}>
        <Text
          accessibilityLabel={`${tooltips.productName}: ${lowStockAlert.product.name}`}
          style={[styles.name, { color: palette.textPrimary }]}
        >
          {lowStockAlert.product.name}
        </Text>
        <View style={styles.meta} accessibilityLabel={tooltips.costCenterName}>
          {costCenters.length > 0 ? (
            costCenters.map((costCenter) => (
              <Chip key={costCenter.id} compact>
                {costCenter.name}
              </Chip>
            ))
          ) : (
            <Text style={{ color: palette.textSecondary }}>-</Text>
          )}
        </View>
      </View>
      <Chip
        compact
        accessibilityLabel={`${tooltips.threshold}: ${lowStockAlert.threshold}`}
        style={{ backgroundColor: palette.warning }}
        textStyle={{ color: palette.primaryContrast }}
      >
        {String(lowStockAlert.threshold)}
      </Chip>
      <LowStockThresholdItemAction lowStockAlert={lowStockAlert} onNotice={onNotice} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingLeft: 16,
    paddingVertical: 8,
    gap: 8,
  },
  body: { flex: 1, gap: 4 },
  name: { fontFamily: fonts.semiBold, fontSize: 14 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
});
