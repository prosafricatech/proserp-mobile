// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/materialIssued/
// SubContractMaterialIssuedListItem.jsx: one material issued row. The used date (when the row has
// one), the product and the quantity with its unit.
// Like web, the row has no actions (user decision, 2026-12-23): web never renders
// SubContractMaterialIssuedItemAction, and it is unconfirmed whether a material-used row's id is
// the material issue id that its document needs. The ported document
// (SubcontractMaterialIssuedItemActions) stays unwired until web turns it on.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { MaterialIssuedListRow } from '../../../../../../../api/modules/projectManagement/types';
import { dictionary } from '../../../../../../../i18n';
import { fonts } from '../../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';
import { readableDate } from '../../../../../../dashboard/format';

const tips = dictionary.tooltips;

// Web reads measurement_unit.symbol.
const unitSymbol = (unit: MaterialIssuedListRow['measurement_unit']) =>
  typeof unit === 'string' ? unit : (unit?.symbol ?? '');

type Props = {
  row: MaterialIssuedListRow;
};

export default function SubcontractMaterialIssuedListItem({ row }: Props) {
  const { palette } = useAppTheme();
  const quantity = `${row.quantity ?? ''} ${unitSymbol(row.measurement_unit)}`.trim();

  return (
    <View style={[styles.row, { borderColor: palette.divider }]}>
      <View style={styles.body}>
        {row.date ? (
          <Text
            accessibilityLabel={`${tips.usedDate}: ${readableDate(row.date, true)}`}
            style={[styles.date, { color: palette.textPrimary }]}
          >
            {readableDate(row.date, true)}
          </Text>
        ) : null}
        <View style={styles.line}>
          <Text
            accessibilityLabel={`${tips.productName}: ${row.product_name ?? ''}`}
            style={[styles.product, { color: palette.textPrimary }]}
          >
            {row.product_name}
          </Text>
          <Text
            accessibilityLabel={`${tips.quantity}: ${quantity}`}
            style={[styles.quantity, { color: palette.textPrimary }]}
          >
            {quantity}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  body: { flex: 1, gap: 4 },
  date: { fontFamily: fonts.medium, fontSize: 17 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  product: { flex: 1, fontSize: 15 },
  quantity: { fontSize: 15, textAlign: 'right' },
});
