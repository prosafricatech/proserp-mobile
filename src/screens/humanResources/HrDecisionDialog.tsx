import React from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Appbar, Button, Modal, Portal, Snackbar } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppTheme } from '../../theme/ThemeProvider';

export type DecisionAction = {
  label: string;
  color: string;
  disabled?: boolean;
  onPress: () => void;
};

type Props = {
  title: string;
  cancelLabel: string;
  actions: DecisionAction[];
  submitting?: boolean;
  errorMessage?: string;
  onErrorDismiss?: () => void;
  onDismiss: () => void;
  children: React.ReactNode;
};

// Full-screen dialog for HR approval decisions (web Dialog fullScreen below lg): content
// plus a footer of coloured decision buttons (reject / approve / …).
export default function HrDecisionDialog({
  title,
  cancelLabel,
  actions,
  submitting,
  errorMessage,
  onErrorDismiss,
  onDismiss,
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
          <KeyboardAwareScrollView
            bottomOffset={24}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </KeyboardAwareScrollView>
          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={onDismiss} disabled={submitting}>
              {cancelLabel}
            </Button>
            {actions.map((action) => (
              <Button
                key={action.label}
                mode="contained"
                buttonColor={action.color}
                loading={submitting}
                disabled={submitting || action.disabled}
                onPress={action.onPress}
              >
                {action.label}
              </Button>
            ))}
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
  content: { padding: 16, gap: 12 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
});
