// Port of live-repo production/boms/BillOfMaterialsListItem.jsx: a BOM's number, its output
// product and quantity, and its actions.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import type { BillOfMaterial } from '../../../api/modules/manufacturing/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import BillOfMaterialItemActions from './BillOfMaterialItemActions';

const tips = dictionary.tooltips;

export default function BillOfMaterialsListItem({
  billOfMaterial,
}: {
  billOfMaterial: BillOfMaterial;
}) {
  const { palette } = useAppTheme();
  const product = billOfMaterial.product?.name ?? '';
  const quantity = `${(billOfMaterial.quantity ?? 0).toLocaleString('en-US')} ${
    billOfMaterial.measurement_unit?.symbol ?? ''
  }`.trim();

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.flex}>
          <Text
            numberOfLines={1}
            accessibilityLabel={`${tips.bomno}: ${billOfMaterial.bomNo}`}
            style={[styles.number, { color: palette.textPrimary }]}
          >
            {billOfMaterial.bomNo}
          </Text>
          <Text
            accessibilityLabel={`${tips.material}: ${product}`}
            style={{ color: palette.textPrimary }}
          >
            {product}
          </Text>
          <Text
            variant="bodySmall"
            accessibilityLabel={`${tips.quantity}: ${quantity}`}
            style={{ color: palette.textSecondary }}
          >
            {quantity}
          </Text>
        </View>
        <BillOfMaterialItemActions billOfMaterial={billOfMaterial} />
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1, gap: 2 },
  number: { fontFamily: fonts.semiBold, fontSize: 15 },
});
