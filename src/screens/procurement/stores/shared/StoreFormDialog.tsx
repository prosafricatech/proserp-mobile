import React from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { ActivityIndicator, Appbar, Button, Modal, Portal, Snackbar } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppTheme } from '../../../../theme/ThemeProvider';

type Props = {
  title: string;
  cancelLabel: string;
  submitLabel: string;
  submitting?: boolean;
  loading?: boolean;
  errorMessage?: string;
  onErrorDismiss?: () => void;
  onDismiss: () => void;
  onSubmit: () => void;
  children: React.ReactNode;
};

// Full-screen form shell for the store dialogs. Web opens StoreForm, ConvertToAsset and the
// sub-store forms in an MUI Dialog that goes full screen below the lg breakpoint (every phone):
// title on top, fields in the middle, Cancel / Submit in DialogActions.
export default function StoreFormDialog({
  title,
  cancelLabel,
  submitLabel,
  submitting,
  loading,
  errorMessage,
  onErrorDismiss,
  onDismiss,
  onSubmit,
  children,
}: Props) {
  const { palette } = useAppTheme();

  return (
    <Portal>
      <Modal
        visible
        dismissable={!submitting}
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={title} />
            <Appbar.Action
              icon="close"
              accessibilityLabel={cancelLabel}
              onPress={onDismiss}
              disabled={submitting}
            />
          </Appbar.Header>

          {loading ? (
            <View style={styles.loading}>
              <ActivityIndicator />
            </View>
          ) : (
            <KeyboardAwareScrollView
              bottomOffset={24}
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </KeyboardAwareScrollView>
          )}

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={onDismiss} disabled={submitting}>
              {cancelLabel}
            </Button>
            <Button
              mode="contained"
              loading={submitting}
              disabled={submitting || loading}
              onPress={onSubmit}
            >
              {submitLabel}
            </Button>
          </View>
        </SafeAreaView>
        <Snackbar visible={!!errorMessage} onDismiss={() => onErrorDismiss?.()} duration={4000}>
          {errorMessage}
        </Snackbar>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, gap: 4 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
});
