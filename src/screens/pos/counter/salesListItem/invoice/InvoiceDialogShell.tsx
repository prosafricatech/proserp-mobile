import React from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Appbar, Modal, Portal, Snackbar } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ErrorState, Loading } from '../../../../../components/common/ScreenState';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

const x = dictionary.posExtra.invoices;

// The MUI Dialogs of the invoice and adjustment actions open full screen below the lg
// breakpoint, i.e. on every phone, so mobile shows them as a full-screen Paper modal.
export function InvoiceDialogFrame({
  onDismiss,
  children,
}: {
  onDismiss: () => void;
  children: React.ReactNode;
}) {
  const { palette } = useAppTheme();
  return (
    <Portal>
      <Modal
        visible
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          {children}
        </SafeAreaView>
      </Modal>
    </Portal>
  );
}

type LayoutProps = {
  title: string;
  onDismiss: () => void;
  // Extra app bar actions (e.g. the PDF button of a document dialog).
  actions?: React.ReactNode;
  // Bottom button row (web DialogActions).
  footer?: React.ReactNode;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  // Messages shown on top of the dialog (a Snackbar behind a modal would be hidden).
  notice?: string;
  onNoticeDismiss?: () => void;
  children?: React.ReactNode;
};

// The inside of a frame: app bar, scrolling content (or loading / error), button row and
// notices. A loader and the form it opens both render a layout inside the same frame, so the
// modal stays open while the details load.
export function InvoiceDialogLayout({
  title,
  onDismiss,
  actions,
  footer,
  loading,
  error,
  onRetry,
  notice,
  onNoticeDismiss,
  children,
}: LayoutProps) {
  const { palette } = useAppTheme();

  return (
    <>
      <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
        <Appbar.Content title={title} titleStyle={styles.title} />
        {actions}
        <Appbar.Action icon="close" accessibilityLabel={x.common.close} onPress={onDismiss} />
      </Appbar.Header>

      {loading ? (
        <View style={styles.flex}>
          <Loading />
        </View>
      ) : error ? (
        <View style={styles.flex}>
          <ErrorState error={error} onRetry={onRetry} />
        </View>
      ) : (
        <KeyboardAwareScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          bottomOffset={24}
        >
          {children}
        </KeyboardAwareScrollView>
      )}

      {footer && !loading && !error ? (
        <View style={[styles.footer, { borderColor: palette.divider }]}>{footer}</View>
      ) : null}

      <Snackbar visible={!!notice} onDismiss={() => onNoticeDismiss?.()} duration={4000}>
        {notice ?? ''}
      </Snackbar>
    </>
  );
}

// A frame with one layout, for dialogs that do not swap their content.
export default function InvoiceDialogShell(props: LayoutProps) {
  return (
    <InvoiceDialogFrame onDismiss={props.onDismiss}>
      <InvoiceDialogLayout {...props} />
    </InvoiceDialogFrame>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  title: { fontFamily: fonts.semiBold, fontSize: 17 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
});
