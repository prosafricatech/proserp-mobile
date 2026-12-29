// Port of live-repo bioProduction/batches/BatchListItem.tsx: one batch in the list, opening the
// batch page: its number and species, farm and unit, the stage it is in, how many are alive of
// those stocked, when it started and its status, with the edit / delete menu beside it.
//
// Web names each value in a tooltip; a phone cannot hover, so the stage, count and start date
// carry a small label. The menu sits beside the link, not inside it, so screen readers reach both.

import { useNavigation, type NavigationProp } from '@react-navigation/native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import type { Batch } from '../../../api/modules/bioProduction/types';
import { dictionary, format } from '../../../i18n';
import type { DrawerParamList } from '../../../navigation/AppDrawer';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { stamp } from '../shared/dateTime';
import BatchItemActions from './BatchItemActions';
import BatchStatusChip from './BatchStatusChip';

const text = dictionary.bioProduction.batches;

type Props = {
  batch: Batch;
  /** The page's notice (the row's edit and delete messages). */
  onNotice: (message: string) => void;
};

export default function BatchListItem({ batch, onNotice }: Props) {
  const { palette } = useAppTheme();
  const navigation = useNavigation<NavigationProp<DrawerParamList>>();

  const field = (label: string, value: string) => (
    <View style={styles.field}>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
    </View>
  );

  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <Pressable
        style={({ pressed }) => [styles.body, { opacity: pressed ? 0.85 : 1 }]}
        accessibilityRole="link"
        accessibilityHint={format(text.mobile.openBatch, { batch: batch.batchNo })}
        onPress={() => navigation.navigate('BioBatchDetail', { id: batch.id })}
      >
        <View style={styles.titleRow}>
          <Text
            numberOfLines={1}
            accessibilityLabel={`${text.labels.batchNo}: ${batch.batchNo}`}
            style={[styles.batchNo, { color: palette.textPrimary }]}
          >
            {batch.batchNo}
          </Text>
          <BatchStatusChip status={batch.status} />
        </View>

        {batch.species_template?.name ? (
          <Text
            numberOfLines={1}
            accessibilityLabel={`${text.labels.species}: ${batch.species_template.name}`}
            style={{ color: palette.textPrimary }}
          >
            {batch.species_template.name}
          </Text>
        ) : null}

        <Text
          numberOfLines={2}
          accessibilityLabel={`${text.labels.farm} / ${text.labels.unit}: ${batch.farm?.name ?? ''} · ${batch.production_unit?.name ?? ''}`}
          style={{ color: palette.textSecondary }}
        >
          {batch.farm?.name} · {batch.production_unit?.name}
        </Text>

        <View style={styles.fields}>
          {field(text.labels.stage, batch.current_stage?.name ?? '—')}
          {field(
            text.labels.currentQuantity,
            `${batch.current_quantity.toLocaleString()} / ${batch.initial_quantity.toLocaleString()}`
          )}
          {field(text.labels.startDate, stamp(batch.start_date))}
        </View>
      </Pressable>

      <BatchItemActions batch={batch} onNotice={onNotice} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: 16,
    paddingRight: 4,
    paddingVertical: 4,
  },
  body: { flex: 1, paddingVertical: 8, paddingRight: 8, gap: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  batchNo: { flex: 1, fontFamily: fonts.semiBold, fontSize: 15 },
  fields: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, rowGap: 6 },
  field: { gap: 2 },
});
