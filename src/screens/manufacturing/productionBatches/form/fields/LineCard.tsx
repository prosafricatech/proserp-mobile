// Mobile stand-in for the Grid rows of web's line lists (InventoryInputsItemRow,
// OtherExpensesItemRow, ByProductsItemRow, OutputsItemRow): a card with the row number, the
// product (or expense) and its remarks, the row's buttons, and the other columns as labelled
// values. Web shows each column's name as a tooltip; here it is the value's label.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

export type LineDetail = { label: string; value: string };

type Props = {
  index: number;
  title: string;
  subtitle?: string | null;
  details: LineDetail[];
  actions?: React.ReactNode;
  children?: React.ReactNode;
};

export default function LineCard({ index, title, subtitle, details, actions, children }: Props) {
  const { palette } = useAppTheme();

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <View style={styles.top}>
        <Text style={[styles.index, { color: palette.textSecondary }]}>{`${index + 1}.`}</Text>
        <View style={styles.grow}>
          <Text style={[styles.title, { color: palette.textPrimary }]}>{title}</Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: palette.textSecondary }]}>{subtitle}</Text>
          ) : null}
        </View>
        {actions ? <View style={styles.actions}>{actions}</View> : null}
      </View>
      {details.length ? (
        <View style={styles.details}>
          {details.map((detail) => (
            <View key={detail.label} style={styles.detail}>
              <Text style={[styles.label, { color: palette.textSecondary }]}>{detail.label}</Text>
              <Text style={[styles.value, { color: palette.textPrimary }]}>{detail.value}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 8 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  index: { fontFamily: fonts.medium, minWidth: 22 },
  grow: { flex: 1 },
  title: { fontFamily: fonts.semiBold, fontSize: 14 },
  subtitle: { fontSize: 13 },
  actions: { flexDirection: 'row', alignItems: 'center' },
  details: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6, paddingLeft: 30 },
  detail: { minWidth: 90 },
  label: { fontSize: 12 },
  value: { fontFamily: fonts.medium, fontSize: 14 },
});
