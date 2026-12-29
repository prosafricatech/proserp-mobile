import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Chip, Text } from 'react-native-paper';
import type { NextOfKin } from '../../../../../api/modules/humanResources/nextOfKins/services';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import NextOfKinItemActions from './NextOfKinItemActions';

const t = dictionary.hr.nextOfKins.list;
const tips = dictionary.tooltips;

// Port of live-repo employees/profile/nextOfKins/NextOfKinsListItem.tsx.
export default function NextOfKinsListItem({ nextOfKin }: { nextOfKin: NextOfKin }) {
  const { palette } = useAppTheme();

  return (
    <Card mode="outlined" style={[styles.card, { backgroundColor: palette.paper }]}>
      <Card.Content style={styles.content}>
        <View style={styles.row}>
          <Text
            style={[styles.name, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.name}: ${nextOfKin.name}`}
          >
            {nextOfKin.name}
          </Text>
          <NextOfKinItemActions nextOfKin={nextOfKin} />
        </View>
        <Text
          variant="bodyMedium"
          style={{ color: palette.textSecondary }}
          accessibilityLabel={`${tips.relationship}: ${nextOfKin.relationship}`}
        >
          {nextOfKin.relationship}
        </Text>
        <View style={styles.row}>
          <Text
            variant="bodyMedium"
            style={[styles.flex, { color: palette.textPrimary }]}
            accessibilityLabel={`${tips.phone}: ${nextOfKin.phone || '-'}`}
          >
            {nextOfKin.phone || '-'}
          </Text>
          {nextOfKin.is_primary ? (
            <Chip
              compact
              mode="outlined"
              style={{ borderColor: palette.success }}
              textStyle={{ color: palette.success }}
            >
              {t.primary}
            </Chip>
          ) : (
            <Chip compact mode="outlined">
              {t.secondary}
            </Chip>
          )}
        </View>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10, borderRadius: 12 },
  content: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { fontFamily: fonts.bold, fontSize: 15, flexShrink: 1 },
  flex: { flex: 1 },
});
