// Port of live-repo bioProduction/batches/BatchStatusChip.tsx: a batch's status as an outlined
// chip, in the primary colour while the batch is on progress.

import React from 'react';
import { StyleSheet } from 'react-native';
import { Chip } from 'react-native-paper';
import type { BatchStatus } from '../../../api/modules/bioProduction/types';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';

const text = dictionary.bioProduction.batches;

export default function BatchStatusChip({ status }: { status: BatchStatus }) {
  const { palette } = useAppTheme();
  const color = status === 'closed' ? palette.textSecondary : palette.primary;

  return (
    <Chip
      compact
      mode="outlined"
      style={[styles.chip, { borderColor: color }]}
      textStyle={[styles.text, { color }]}
    >
      {text.status[status] ?? status}
    </Chip>
  );
}

const styles = StyleSheet.create({
  chip: { alignSelf: 'flex-start', backgroundColor: 'transparent' },
  text: { fontSize: 12 },
});
