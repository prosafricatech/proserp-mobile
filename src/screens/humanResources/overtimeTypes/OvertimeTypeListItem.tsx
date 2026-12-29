import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Text } from 'react-native-paper';
import type { OvertimeType } from '../../../api/modules/humanResources/overtimeTypes/services';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import OvertimeTypeItemActions from './OvertimeTypeItemActions';

type Props = { overtimeType: OvertimeType };

const t = dictionary.hr.overtimeTypes.list;

export default function OvertimeTypeListItem({ overtimeType }: Props) {
  const { palette } = useAppTheme();
  const taxColor = overtimeType.is_taxable ? palette.warning : palette.success;

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.row}>
        <View style={styles.text}>
          <Text variant="titleMedium" style={{ color: palette.textPrimary }}>
            {overtimeType.name}
          </Text>
          <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
            {`${overtimeType.code || '-'} · ${Number(overtimeType.multiplier).toFixed(2)}x`}
          </Text>
          <Chip
            compact
            mode="outlined"
            style={[styles.chip, { borderColor: taxColor }]}
            textStyle={{ color: taxColor }}
          >
            {overtimeType.is_taxable ? t.taxable : t.nonTaxable}
          </Chip>
        </View>
        <OvertimeTypeItemActions overtimeType={overtimeType} />
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  text: { flex: 1, gap: 4 },
  chip: { alignSelf: 'flex-start' },
});
