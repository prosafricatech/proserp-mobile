// Port of live-repo bioProduction/BioStatusChip.tsx: a master's Active / Inactive status.

import React from 'react';
import { StyleSheet } from 'react-native';
import { Chip } from 'react-native-paper';
import type { BioStatus } from '../../../api/modules/bioProduction/types';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';

const common = dictionary.bioProduction.common;

export default function BioStatusChip({ status }: { status: BioStatus }) {
  const { palette } = useAppTheme();
  const active = status === 'active';
  // Web: an outlined chip, green when active and grey otherwise.
  const color = active ? palette.success : palette.textSecondary;

  return (
    <Chip
      compact
      mode="outlined"
      style={[styles.chip, { borderColor: active ? palette.success : palette.divider }]}
      textStyle={[styles.text, { color }]}
      accessibilityLabel={`${common.status}: ${active ? common.active : common.inactive}`}
    >
      {active ? common.active : common.inactive}
    </Chip>
  );
}

const styles = StyleSheet.create({
  chip: { alignSelf: 'flex-start', backgroundColor: 'transparent' },
  text: { fontSize: 12 },
});
