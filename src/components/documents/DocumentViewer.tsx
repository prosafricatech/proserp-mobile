import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Appbar, Modal, Portal, Snackbar } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { dictionary } from '../../i18n';
import { shareExcel, sharePdf } from '../../lib/files/share';
import { useAppTheme } from '../../theme/ThemeProvider';
import { Loading } from '../common/ScreenState';

const t = dictionary.processApproval.form.documents;

type Props = {
  title: string;
  fileName: string;
  // null while the details are still loading.
  html: string | null;
  onDismiss: () => void;
  // Documents whose web dialog has an Excel export (requisitions, sales shifts).
  excel?: () => Promise<ArrayBuffer>;
  // The workbook's name when web names it differently from the PDF; `fileName` otherwise.
  excelFileName?: string;
  // Page size in points for the PDF export (the 80mm thermal payslip); A4 when omitted.
  printSize?: { width: number; height: number };
  // Extra controls under the app bar (e.g. web's A4 / 80mm switch).
  toolbar?: React.ReactNode;
};

// Mobile version of web's document dialog (PreviewTopBar + FileExportGrid): the document
// on screen, and PDF / Excel buttons that open the share sheet instead of downloading.
export default function DocumentViewer({
  title,
  fileName,
  html,
  onDismiss,
  excel,
  excelFileName,
  printSize,
  toolbar,
}: Props) {
  const { palette } = useAppTheme();
  const [busy, setBusy] = useState<'pdf' | 'excel' | null>(null);
  const [notice, setNotice] = useState('');

  const run = async (kind: 'pdf' | 'excel') => {
    if (!html) return;
    setBusy(kind);
    try {
      if (kind === 'pdf') await sharePdf(html, `${fileName}.pdf`, printSize);
      else if (excel) await shareExcel(await excel(), `${excelFileName ?? fileName}.xlsx`);
    } catch {
      setNotice(t.exportFailed);
    } finally {
      setBusy(null);
    }
  };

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
            {excel ? (
              <Appbar.Action
                icon="microsoft-excel"
                accessibilityLabel={t.excel}
                disabled={!html || !!busy}
                onPress={() => void run('excel')}
              />
            ) : null}
            <Appbar.Action
              icon="file-pdf-box"
              accessibilityLabel={t.pdf}
              disabled={!html || !!busy}
              onPress={() => void run('pdf')}
            />
            <Appbar.Action icon="close" accessibilityLabel={t.close} onPress={onDismiss} />
          </Appbar.Header>
          {toolbar}
          {html ? (
            <WebView
              originWhitelist={['*']}
              source={{ html }}
              style={styles.flex}
              setBuiltInZoomControls
              scalesPageToFit
            />
          ) : (
            <View style={styles.flex}>
              <Loading />
            </View>
          )}
          {busy ? (
            <View style={[styles.busy, { backgroundColor: palette.background }]}>
              <Loading />
            </View>
          ) : null}
        </SafeAreaView>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  busy: { position: 'absolute', left: 0, right: 0, bottom: 0, top: 56, opacity: 0.85 },
});
