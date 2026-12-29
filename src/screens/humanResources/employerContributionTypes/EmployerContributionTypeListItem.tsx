import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Text } from 'react-native-paper';
import type { EmployerContributionType } from '../../../api/modules/humanResources/employerContributionTypes/services';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import EmployerContributionTypeItemActions from './EmployerContributionTypeItemActions';

type Props = { contributionType: EmployerContributionType };

const t = dictionary.hr.employerContributionTypes;

export default function EmployerContributionTypeListItem({ contributionType }: Props) {
  const { palette } = useAppTheme();
  const isStatutory = contributionType.category === 'statutory';
  const categoryColor = isStatutory ? palette.warning : palette.textSecondary;
  const method =
    t.list.computationMethods[contributionType.computation_method] ??
    contributionType.computation_method.replaceAll('_', ' ');

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.row}>
        <View style={styles.text}>
          <Text variant="titleMedium" style={{ color: palette.textPrimary }}>
            {contributionType.name}
          </Text>
          <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
            {`${contributionType.code || '-'} · ${method}`}
          </Text>
          <Text style={{ color: palette.textPrimary }}>
            {`${t.form.labels.defaultValue}: ${Number(
              contributionType.default_value || 0
            ).toLocaleString('en-US')}`}
          </Text>
          <Chip
            compact
            mode="outlined"
            style={[styles.chip, { borderColor: categoryColor }]}
            textStyle={{ color: categoryColor }}
          >
            {isStatutory ? t.list.statutory : t.list.voluntary}
          </Chip>
          <Text variant="bodySmall" numberOfLines={1} style={{ color: palette.textSecondary }}>
            {contributionType.description || '-'}
          </Text>
        </View>
        <EmployerContributionTypeItemActions contributionType={contributionType} />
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
