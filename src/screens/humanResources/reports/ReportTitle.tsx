import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

// Web report heading: an h3 title with an InfoHint. Phones have no hover, so the info icon
// shows or hides the hint under the title.
export default function ReportTitle({ title, hint }: { title: string; hint: string }) {
  const { palette } = useAppTheme();
  const [showHint, setShowHint] = useState(false);

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text style={[styles.title, { color: palette.textPrimary }]}>{title}</Text>
        <IconButton
          icon={showHint ? 'information' : 'information-outline'}
          size={18}
          style={styles.icon}
          accessibilityLabel={hint}
          onPress={() => setShowHint((value) => !value)}
        />
      </View>
      {showHint ? (
        <Text variant="bodySmall" style={[styles.hint, { color: palette.textSecondary }]}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center' },
  icon: { margin: 0 },
  hint: { textAlign: 'center' },
});
