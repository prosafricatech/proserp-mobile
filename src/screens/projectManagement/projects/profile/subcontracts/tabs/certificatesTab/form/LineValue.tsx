// One figure of a certificate line row. Web shows these figures bare, with their names as
// tooltips; mobile prints the name above the value.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { fonts } from '../../../../../../../../theme/palette';
import { useAppTheme } from '../../../../../../../../theme/ThemeProvider';

type Props = {
  label: string;
  value: string;
  bold?: boolean;
};

export default function LineValue({ label, value, bold }: Props) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.value} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={[{ color: palette.textPrimary }, bold && styles.bold]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  value: { minWidth: '20%', gap: 2 },
  bold: { fontFamily: fonts.semiBold },
});
