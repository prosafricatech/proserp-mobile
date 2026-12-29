import React from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Appbar, Button, Modal, Portal, Snackbar } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';

type Props = {
  title: string;
  closeLabel: string;
  onClose: () => void;
  notice?: string;
  noticeIsError?: boolean;
  onNoticeDismiss?: () => void;
  children: React.ReactNode;
};

// Full-screen shell for the store report dialogs (web StockReport, ItemMovement and
// StockMovement render DialogTitle + DialogContent + DialogActions inside a Dialog that is
// full screen below lg). The filters and the on-screen report scroll together; the Close
// button stays at the bottom like web DialogActions.
export default function ReportDialog({
  title,
  closeLabel,
  onClose,
  notice,
  noticeIsError,
  onNoticeDismiss,
  children,
}: Props) {
  const { palette } = useAppTheme();

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onClose}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={title} />
            <Appbar.Action
              icon="close-circle-outline"
              accessibilityLabel={dictionary.tooltips.close}
              onPress={onClose}
            />
          </Appbar.Header>
          <KeyboardAwareScrollView
            bottomOffset={24}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </KeyboardAwareScrollView>
          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button mode="outlined" onPress={onClose}>
              {closeLabel}
            </Button>
          </View>
        </SafeAreaView>
        <Snackbar
          visible={!!notice}
          onDismiss={() => onNoticeDismiss?.()}
          duration={3000}
          style={noticeIsError ? { backgroundColor: palette.error } : undefined}
        >
          {notice}
        </Snackbar>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', padding: 12, borderTopWidth: 1 },
});
