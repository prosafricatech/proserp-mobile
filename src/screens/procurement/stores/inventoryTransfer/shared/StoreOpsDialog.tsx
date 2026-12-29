import React from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { ActivityIndicator, Appbar, Button, Modal, Portal, Snackbar } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

export type StoreOpsDialogAction = {
  key: string;
  label: string;
  onPress: () => void;
  // Web LoadingButton colours (e.g. Reject = error, Hold = warning, Approve = success).
  color?: string;
  mode?: 'text' | 'outlined' | 'contained';
  disabled?: boolean;
};

type Props = {
  title: string;
  cancelLabel: string;
  onDismiss: () => void;
  actions: StoreOpsDialogAction[];
  // A save is running: the dialog cannot be dismissed and the buttons show progress.
  submitting?: boolean;
  // The record is still loading (web Skeleton / BackdropSpinner).
  loading?: boolean;
  errorMessage?: string;
  onErrorDismiss?: () => void;
  // Dialogs that must appear above this one (e.g. "Unsaved Changes").
  overlay?: React.ReactNode;
  children: React.ReactNode;
};

// Full-screen dialog shell for the store tabs' forms. Web opens these MUI dialogs full screen
// below the lg breakpoint, which is every phone.
export default function StoreOpsDialog({
  title,
  cancelLabel,
  onDismiss,
  actions,
  submitting,
  loading,
  errorMessage,
  onErrorDismiss,
  overlay,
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
            {actions.map((action) => (
              <Button
                key={action.key}
                mode={action.mode ?? 'contained'}
                buttonColor={action.mode === 'text' ? undefined : action.color}
                textColor={action.mode === 'text' ? action.color : undefined}
                loading={submitting}
                disabled={submitting || loading || action.disabled}
                onPress={action.onPress}
              >
                {action.label}
              </Button>
            ))}
          </View>
        </SafeAreaView>
        {overlay}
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
  content: { padding: 16, gap: 6, paddingBottom: 32 },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
});
