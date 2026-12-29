import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { fonts } from '../../theme/palette';
import { useAppTheme } from '../../theme/ThemeProvider';

// Web FieldLabel: a label with an info icon whose tooltip explains the field. Phones have no
// hover, so tapping the icon shows or hides the hint under the label.
export default function HrFieldLabel({ label, hint }: { label: string; hint: string }) {
  const { palette } = useAppTheme();
  const [showHint, setShowHint] = useState(false);

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text style={[styles.label, { color: palette.textSecondary }]}>{label}</Text>
        <IconButton
          icon={showHint ? 'information' : 'information-outline'}
          size={16}
          style={styles.icon}
          accessibilityLabel={hint}
          onPress={() => setShowHint((value) => !value)}
        />
      </View>
      {showHint ? (
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center' },
  label: { fontFamily: fonts.semiBold, fontSize: 13 },
  icon: { margin: 0 },
});
