import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import type { PriceList } from '../../../api/modules/pos/priceLists/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import PriceListsItemAction from './PriceListsItemAction';

const tips = dictionary.tooltips;

type Props = {
  priceList: PriceList;
  fuelPriceLists?: boolean;
  onNotice: (message: string) => void;
};

// Port of live-repo pos/priceLists/PriceListsItem.tsx: effective date, narration and actions.
export default function PriceListsItem({ priceList, fuelPriceLists, onNotice }: Props) {
  const { palette } = useAppTheme();
  const effectiveDate = readableDate(priceList.effective_date);
  const narration = priceList.narration || '-';

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.row}>
        <View style={styles.flex}>
          <Text
            style={[styles.date, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.effectiveDate}: ${effectiveDate}`}
          >
            {effectiveDate}
          </Text>
          <Text
            style={{ color: palette.textSecondary }}
            accessibilityLabel={`${tips.narration}: ${narration}`}
          >
            {narration}
          </Text>
        </View>
        <PriceListsItemAction
          priceList={priceList}
          fuelPriceLists={fuelPriceLists}
          onNotice={onNotice}
        />
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1, gap: 2 },
  date: { fontFamily: fonts.semiBold, fontSize: 14 },
});
