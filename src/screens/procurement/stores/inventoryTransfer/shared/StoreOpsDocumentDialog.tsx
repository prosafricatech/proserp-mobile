import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Appbar, Button, Modal, Portal } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ErrorState, Loading } from '../../../../../components/common/ScreenState';
import DocumentViewer from '../../../../../components/documents/DocumentViewer';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';

const t = dictionary.procurementExtra.storeOps.common;

type Props = {
  title: string;
  fileName: string;
  loading: boolean;
  error?: unknown;
  onRetry?: () => void;
  // The PDF port (expo-print HTML); null until the record has loaded.
  pdfHtml: string | null;
  onDismiss: () => void;
  // The ONSCREEN port, rendered natively.
  children: React.ReactNode;
};

// Web document dialog below the lg breakpoint: ONSCREEN (default) and PDF. The on-screen
// document is shown here; the PDF action opens the PDF version with its share button.
export default function StoreOpsDocumentDialog({
  title,
  fileName,
  loading,
  error,
  onRetry,
  pdfHtml,
  onDismiss,
  children,
}: Props) {
  const { palette } = useAppTheme();
  const [pdfOpen, setPdfOpen] = useState(false);

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onDismiss}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={title} />
            <Appbar.Action
              icon="file-pdf-box"
              accessibilityLabel={t.pdf}
              disabled={!pdfHtml}
              onPress={() => setPdfOpen(true)}
            />
            <Appbar.Action icon="close" accessibilityLabel={t.close} onPress={onDismiss} />
          </Appbar.Header>

          {loading ? (
            <Loading />
          ) : error ? (
            <ErrorState error={error} onRetry={onRetry} />
          ) : (
            <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
          )}

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button mode="outlined" onPress={onDismiss}>
              {t.close}
            </Button>
          </View>
        </SafeAreaView>
      </Modal>
      {pdfOpen && pdfHtml ? (
        <DocumentViewer
          title={title}
          fileName={fileName}
          html={pdfHtml}
          onDismiss={() => setPdfOpen(false)}
        />
      ) : null}
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 16, paddingBottom: 32 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    padding: 12,
    borderTopWidth: 1,
  },
});
