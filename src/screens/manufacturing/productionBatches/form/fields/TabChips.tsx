// Mobile stand-in for the MUI Tabs of live-repo ProductionBatchesForm / ProductionBatchesForm2
// (Inventory inputs, Other expenses, By-products, Outputs, Summary): a wrapping row of chips,
// the selected one filled.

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
            style={[styles.chip, selected ? { backgroundColor: palette.primary } : null]}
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
  chip: { minHeight: 44, justifyContent: 'center' },
});
