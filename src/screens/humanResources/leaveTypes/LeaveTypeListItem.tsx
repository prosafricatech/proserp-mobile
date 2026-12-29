import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Text } from 'react-native-paper';
import type { LeaveType } from '../../../api/modules/humanResources/leaveTypes/services';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import LeaveTypeItemActions from './LeaveTypeItemActions';

type Props = { leaveType: LeaveType };

export default function LeaveTypeListItem({ leaveType }: Props) {
  const { palette } = useAppTheme();

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.row}>
        <View style={styles.text}>
          <Text variant="titleMedium" style={{ color: palette.textPrimary }}>
            {leaveType.name}
          </Text>
          <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
            {`${dictionary.hr.leaveTypes.form.labels.daysPerYear}: ${leaveType.days_per_year}`}
          </Text>
        </View>
        <LeaveTypeItemActions leaveType={leaveType} />
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  text: { flex: 1, gap: 4 },
});
