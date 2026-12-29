// Port of live-repo projectManagement/projects/profile/subcontracts/tabs/materialIssued/
// MaterialIssuedSelector.jsx: the "Aggregated" switch of the material issued list.
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Switch, Text } from 'react-native-paper';
import { dictionary } from '../../../../../../../i18n';
import { useAppTheme } from '../../../../../../../theme/ThemeProvider';

const t = dictionary.projectManagement.subcontracts.materialIssued;

type Props = {
  aggregated: boolean;
  onChange: (aggregated: boolean) => void;
};

export default function MaterialIssuedSelector({ aggregated, onChange }: Props) {
  const { palette } = useAppTheme();

  // Web FormControlLabel: the label toggles the switch too.
  return (
    <Pressable
      onPress={() => onChange(!aggregated)}
      accessibilityRole="switch"
      accessibilityState={{ checked: aggregated }}
      accessibilityLabel={t.aggregated}
      style={styles.row}
    >
      <Switch value={aggregated} onValueChange={onChange} color={palette.primary} />
      <Text style={{ color: palette.textPrimary }}>{t.aggregated}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
});
