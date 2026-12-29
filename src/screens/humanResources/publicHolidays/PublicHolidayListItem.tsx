import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Text } from 'react-native-paper';
import type { PublicHoliday } from '../../../api/modules/humanResources/publicHolidays/services';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { readableDate } from '../../dashboard/format';
import PublicHolidayItemActions from './PublicHolidayItemActions';

type Props = { publicHoliday: PublicHoliday };

const t = dictionary.hr.publicHolidays.list;

export default function PublicHolidayListItem({ publicHoliday }: Props) {
  const { palette } = useAppTheme();

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.row}>
        <View style={styles.text}>
          <Text variant="titleMedium" style={{ color: palette.textPrimary }}>
            {publicHoliday.name}
          </Text>
          <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
            {readableDate(publicHoliday.date, false)}
          </Text>
          <Chip
            compact
            style={[
              styles.chip,
              { backgroundColor: publicHoliday.is_paid ? palette.primary : palette.divider },
            ]}
            textStyle={{
              color: publicHoliday.is_paid ? palette.primaryContrast : palette.textPrimary,
            }}
          >
            {publicHoliday.is_paid ? t.isPaid : t.notPaid}
          </Chip>
        </View>
        <PublicHolidayItemActions publicHoliday={publicHoliday} />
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
