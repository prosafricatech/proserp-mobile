// Mobile stand-in for the shift form's MUI Tabs (the four main tabs and each cashier's four
// tabs): a wrapping row of chips, the selected one filled, like the station form's tabs.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip } from 'react-native-paper';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

type Props = {
  tabs: string[];
  active: number;
  onChange: (index: number) => void;
};

export default function TabChips({ tabs, active, onChange }: Props) {
  const { palette } = useAppTheme();

  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {tabs.map((label, index) => {
        const selected = index === active;
        return (
          <Chip
            key={label}
            selected={selected}
            showSelectedCheck={false}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(index)}
            style={selected ? { backgroundColor: palette.primary } : null}
            textStyle={selected ? { color: palette.primaryContrast } : null}
          >
            {label}
          </Chip>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
