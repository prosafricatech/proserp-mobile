// Port of live-repo assets/glMappings/AssetGlMappingListItem.tsx in its phone layout (web's `list`
// view below md): the category as the card's title with the row actions beside it, then the four
// ledgers as label / value pairs, '-' when one is missing.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Divider, Text } from 'react-native-paper';
import type { AssetGlMapping } from '../../../api/modules/assets/glMappings/services';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import AssetGlMappingItemActions from './AssetGlMappingItemActions';

const labels = dictionary.assets.glMappings.list.labels;

type Props = {
  mapping: AssetGlMapping;
  onNotice: (message: string) => void;
};

export default function AssetGlMappingListItem({ mapping, onNotice }: Props) {
  const { palette } = useAppTheme();

  const ledgers = [
    { key: 'asset', label: labels.assetLedger, value: mapping.asset_ledger?.name },
    {
      key: 'accumulatedDepreciation',
      label: labels.accumulatedDepreciationLedger,
      value: mapping.accumulated_depreciation_ledger?.name,
    },
    {
      key: 'depreciationExpense',
      label: labels.depreciationExpenseLedger,
      value: mapping.depreciation_expense_ledger?.name,
    },
    {
      key: 'disposalGainLoss',
      label: labels.disposalGainLossLedger,
      value: mapping.disposal_gain_loss_ledger?.name,
    },
  ];

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.header}>
          <Text
            accessibilityLabel={`${labels.category}: ${mapping.product_category?.name ?? ''}`}
            style={[styles.category, { color: palette.textPrimary }]}
          >
            {mapping.product_category?.name}
          </Text>
          <AssetGlMappingItemActions mapping={mapping} onNotice={onNotice} />
        </View>

        <Divider />

        {ledgers.map((ledger) => (
          <View key={ledger.key} style={styles.field}>
            <Text variant="bodySmall" style={[styles.label, { color: palette.textSecondary }]}>
              {ledger.label}
            </Text>
            <Text variant="bodyMedium" style={[styles.value, { color: palette.textPrimary }]}>
              {ledger.value || '-'}
            </Text>
          </View>
        ))}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  category: { flex: 1, fontFamily: fonts.semiBold, fontSize: 15 },
  field: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  // Web keeps the label whole; half the width at most leaves room for long ledger names.
  label: { flexShrink: 0, maxWidth: '50%' },
  value: { flex: 1, textAlign: 'right' },
});
