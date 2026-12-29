import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Modal, Portal } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';

// Mobile form of the web report dialogs (MUI Dialog, full screen below lg): the report fills
// the screen and a Close button sits in the footer like web's DialogActions. The Android back
// button closes it too.
export default function ReportModal({
  closeLabel,
  onClose,
  children,
}: {
  closeLabel: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { palette } = useAppTheme();

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onClose}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <View style={styles.flex}>{children}</View>
          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button
              mode="outlined"
              compact
              onPress={onClose}
              accessibilityHint={dictionary.tooltips.close}
            >
              {closeLabel}
            </Button>
          </View>
        </SafeAreaView>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  modal: { flex: 1, margin: 0 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', padding: 8, borderTopWidth: 1 },
});
