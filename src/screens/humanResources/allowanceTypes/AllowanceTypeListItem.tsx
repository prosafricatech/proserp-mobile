import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Text } from 'react-native-paper';
import type { AllowanceType } from '../../../api/modules/humanResources/allowanceTypes/services';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import AllowanceTypeItemActions from './AllowanceTypeItemActions';

type Props = { allowanceType: AllowanceType };

const t = dictionary.hr.allowanceTypes;

export default function AllowanceTypeListItem({ allowanceType }: Props) {
  const { palette } = useAppTheme();
  const taxColor = allowanceType.is_taxable ? palette.warning : palette.success;

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.row}>
        <View style={styles.text}>
          <Text variant="titleMedium" style={{ color: palette.textPrimary }}>
            {allowanceType.name}
          </Text>
          <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
            {allowanceType.code || '-'}
          </Text>
          <View style={styles.meta}>
            <Chip
              compact
              mode="outlined"
              style={{ borderColor: taxColor }}
              textStyle={{ color: taxColor }}
            >
              {allowanceType.is_taxable ? t.list.taxable : t.list.nonTaxable}
            </Chip>
            <Text style={{ color: palette.textPrimary }}>
              {`${t.form.labels.defaultValue}: ${Number(
                allowanceType.default_value || 0
              ).toLocaleString('en-US')}`}
            </Text>
          </View>
          <Text variant="bodySmall" numberOfLines={1} style={{ color: palette.textSecondary }}>
            {allowanceType.description || '-'}
          </Text>
        </View>
        <AllowanceTypeItemActions allowanceType={allowanceType} />
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  text: { flex: 1, gap: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
});
