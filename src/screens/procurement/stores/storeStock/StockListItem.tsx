import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { StockListItem as StockRow } from '../../../../api/modules/procurement/stores/stock/services';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import type { NoticeState } from '../shared/Notice';
import StockListItemAction from './StockListItemAction';

const tooltips = dictionary.tooltips;

// Port of live-repo storeStock/StockListItem.jsx: product, category and balance with unit.
export default function StockListItem({
  productStock,
  onNotice,
}: {
  productStock: StockRow;
  onNotice: (notice: NoticeState) => void;
}) {
  const { palette } = useAppTheme();
  const balance = `${productStock.balance} ${productStock.measurement_unit.symbol}`;

  return (
    <View style={[styles.row, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <View style={styles.body}>
        <Text
          accessibilityLabel={`${tooltips.brandAndName}: ${productStock.name}`}
          style={[styles.name, { color: palette.textPrimary }]}
        >
          {productStock.name}
        </Text>
        <View style={styles.meta}>
          <Text
            accessibilityLabel={`${tooltips.productCategory}: ${productStock.category_name ?? ''}`}
            style={[styles.category, { color: palette.textSecondary }]}
          >
            {productStock.category_name}
          </Text>
          <Text
            accessibilityLabel={`${tooltips.stock}: ${balance}`}
            style={[styles.balance, { color: palette.textPrimary }]}
          >
            {balance}
          </Text>
        </View>
      </View>
      <StockListItemAction productStock={productStock} onNotice={onNotice} />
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
    minHeight: 56,
  },
  body: { flex: 1, gap: 2, paddingRight: 8 },
  name: { fontFamily: fonts.semiBold, fontSize: 14 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  category: { flex: 1 },
  balance: { fontFamily: fonts.medium },
});
