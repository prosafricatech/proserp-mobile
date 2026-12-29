import dayjs from 'dayjs';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import type { EmployeeEmployerContribution } from '../../../../../api/modules/humanResources/employeeEmployerContributions/services';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import EmployeeEmployerContributionItemAction from './EmployeeEmployerContributionItemAction';

const t = dictionary.hr.employeeEmployerContributions.list;
const tips = dictionary.tooltips;

const formatDate = (value?: string | null) => (value ? dayjs(value).format('YYYY-MM-DD') : '');

// Port of live-repo employees/profile/employeeEmployerContributions/
// EmployeeEmployerContributionsListItem.tsx.
export default function EmployeeEmployerContributionsListItem({
  employeeEmployerContribution,
}: {
  employeeEmployerContribution: EmployeeEmployerContribution;
}) {
  const { palette } = useAppTheme();
  const contribution = employeeEmployerContribution;

  const stat = (label: string, value: string) => (
    <View style={styles.stat} accessibilityLabel={`${label}: ${value}`}>
      <Text style={{ color: palette.textPrimary }}>{value}</Text>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
    </View>
  );

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text
              accessibilityLabel={tips.contributionType}
              style={[styles.title, { color: palette.textPrimary }]}
            >
              {contribution.contribution_type?.name ||
                t.typeFallback.replace('{id}', String(contribution.employer_contribution_type_id))}
            </Text>
            {contribution.member_no ? (
              <Text
                variant="bodySmall"
                accessibilityLabel={tips.memberNo}
                style={{ color: palette.textSecondary }}
              >
                {t.memberNo.replace('{no}', contribution.member_no)}
              </Text>
            ) : null}
          </View>
          <EmployeeEmployerContributionItemAction employeeEmployerContribution={contribution} />
        </View>
        <View style={styles.row}>
          {stat(tips.value, Number(contribution.value || 0).toLocaleString('en-US'))}
          {stat(tips.effectiveFrom, formatDate(contribution.effective_from) || '-')}
          {stat(tips.effectiveTo, formatDate(contribution.effective_to) || t.openEnded)}
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  flex: { flex: 1 },
  title: { fontFamily: fonts.semiBold, fontSize: 15 },
  stat: { minWidth: 90 },
});
