import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Dialog, Portal, Text } from 'react-native-paper';
import { useAppTheme } from '../../theme/ThemeProvider';

export type BulkLine = { label: string; value: string; note?: string };

type Props = {
  visible: boolean;
  title: string;
  intro: string;
  lines: BulkLine[];
  warning: string;
  cancelLabel: string;
  continueLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
};

// Web "Confirm Bulk …" dialog: the backend refused a save that would touch employees'
// existing records and returned the counts; continuing resends it with force_update.
export default function HrBulkConfirmDialog({
  visible,
  title,
  intro,
  lines,
  warning,
  cancelLabel,
  continueLabel,
  onCancel,
  onConfirm,
}: Props) {
  const { palette } = useAppTheme();

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onCancel}>
        <Dialog.Title>{title}</Dialog.Title>
        <Dialog.Content style={styles.content}>
          <Text style={{ color: palette.textSecondary }}>{intro}</Text>
          {lines.map((line) => (
            <View key={line.label}>
              <Text style={{ color: palette.textPrimary }}>
                <Text style={styles.bold}>{line.label}</Text> {line.value}
              </Text>
              {line.note ? (
                <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                  {line.note}
                </Text>
              ) : null}
            </View>
          ))}
          <Text style={{ color: palette.warning }}>{warning}</Text>
        </Dialog.Content>
        <Dialog.Actions>
          <Button mode="outlined" onPress={onCancel}>
            {cancelLabel}
          </Button>
          <Button mode="contained" buttonColor={palette.warning} onPress={onConfirm}>
            {continueLabel}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  content: { gap: 10 },
  bold: { fontWeight: '700' },
});
