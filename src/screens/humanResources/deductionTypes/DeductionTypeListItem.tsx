import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Text } from 'react-native-paper';
import type { DeductionType } from '../../../api/modules/humanResources/deductionTypes/services';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import DeductionTypeItemActions from './DeductionTypeItemActions';

type Props = { deductionType: DeductionType };

const t = dictionary.hr.deductionTypes;

export default function DeductionTypeListItem({ deductionType }: Props) {
  const { palette } = useAppTheme();
  const isStatutory = deductionType.category === 'statutory';
  const categoryColor = isStatutory ? palette.warning : palette.textSecondary;
  const taxColor = deductionType.is_pre_tax ? palette.success : palette.textSecondary;
  const method =
    t.list.computationMethods[deductionType.computation_method] ??
    deductionType.computation_method.replaceAll('_', ' ');

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.row}>
        <View style={styles.text}>
          <Text variant="titleMedium" style={{ color: palette.textPrimary }}>
            {deductionType.name}
          </Text>
          <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
            {`${deductionType.code || '-'} · ${method}`}
          </Text>
          <Text style={{ color: palette.textPrimary }}>
            {`${t.form.labels.defaultValue}: ${Number(
              deductionType.default_value || 0
            ).toLocaleString('en-US')}`}
          </Text>
          <View style={styles.chips}>
            <Chip
              compact
              mode="outlined"
              style={{ borderColor: categoryColor }}
              textStyle={{ color: categoryColor }}
            >
              {isStatutory ? t.list.statutory : t.list.voluntary}
            </Chip>
            <Chip
              compact
              mode="outlined"
              style={{ borderColor: taxColor }}
              textStyle={{ color: taxColor }}
            >
              {deductionType.is_pre_tax ? t.list.preTax : t.list.postTax}
            </Chip>
          </View>
        </View>
        <DeductionTypeItemActions deductionType={deductionType} />
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  text: { flex: 1, gap: 4 },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
});
