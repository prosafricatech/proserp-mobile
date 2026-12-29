import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';
import type { MyHrNextOfKin } from '../../../../api/modules/humanResources/myHr/nextOfKin/services';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';

const t = dictionary.myHr.nextOfKin;

// Port of live-repo humanResources/myHr/nextOfKinTab/NextOfKinsListItem.tsx.
export default function NextOfKinsListItem({ nextOfKin }: { nextOfKin: MyHrNextOfKin }) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.card, { backgroundColor: palette.paper, borderColor: palette.divider }]}>
      <View style={styles.row}>
        <Text style={[styles.name, { color: palette.textPrimary }]}>{nextOfKin.name}</Text>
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
      <Text
        variant="bodyMedium"
        style={{ color: palette.textSecondary }}
        accessibilityLabel={`${t.relationship}: ${nextOfKin.relationship}`}
      >
        {nextOfKin.relationship}
      </Text>
      <Text
        variant="bodyMedium"
        style={{ color: palette.textPrimary }}
        accessibilityLabel={`${t.phone}: ${nextOfKin.phone || '-'}`}
      >
        {nextOfKin.phone || '-'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 10, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { fontFamily: fonts.bold, fontSize: 15, flexShrink: 1 },
});
