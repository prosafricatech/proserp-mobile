import React from 'react';
import { StyleSheet, View } from 'react-native';
import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewRef,
} from 'react-native-keyboard-controller';
import { Appbar, Modal, Portal, Snackbar } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppTheme } from '../../theme/ThemeProvider';
import { Loading } from './ScreenState';

type Props = {
  title: string;
  closeLabel: string;
  onDismiss: () => void;
  // Extra app bar actions (e.g. the PDF button of a document dialog).
  actions?: React.ReactNode;
  // Bottom button row (web DialogActions).
  footer?: React.ReactNode;
  // Controls shown above the scrolling body (e.g. tab chips).
  header?: React.ReactNode;
  loading?: boolean;
  dismissable?: boolean;
  notice?: string;
  onNoticeDismiss?: () => void;
  scrollRef?: React.Ref<KeyboardAwareScrollViewRef>;
  children?: React.ReactNode;
};

// The MUI Dialog shell the GRN and purchase bill dialogs use on web: they go full screen
// below the lg breakpoint, which is every phone.
export default function FullScreenDialog({
  title,
  closeLabel,
  onDismiss,
  actions,
  footer,
  header,
  loading,
  dismissable = true,
  notice,
  onNoticeDismiss,
  scrollRef,
  children,
}: Props) {
  const { palette } = useAppTheme();

  return (
    <Portal>
      <Modal
        visible
        dismissable={dismissable}
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={title} />
            {actions}
            <Appbar.Action
              icon="close"
              accessibilityLabel={closeLabel}
              disabled={!dismissable}
              onPress={onDismiss}
            />
          </Appbar.Header>

          {header}

          {loading ? (
            <View style={styles.flex}>
              <Loading />
            </View>
          ) : (
            <KeyboardAwareScrollView
              ref={scrollRef}
              style={styles.flex}
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
              bottomOffset={24}
            >
              {children}
            </KeyboardAwareScrollView>
          )}

          {footer ? (
            <View style={[styles.footer, { borderColor: palette.divider }]}>{footer}</View>
          ) : null}
        </SafeAreaView>
        <Snackbar visible={!!notice} onDismiss={() => onNoticeDismiss?.()} duration={4000}>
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
  footer: {
    borderTopWidth: 1,
    padding: 12,
    gap: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
  },
});
