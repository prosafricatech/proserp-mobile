// Upload dialog of live-repo payrollPeriods/tabs/PayrollPeriodAdvancesTab.tsx.
import { useMutation } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  Appbar,
  Button,
  Icon,
  Modal,
  Portal,
  ProgressBar,
  Snackbar,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getErrorMessage } from '../../../../api/client';
import { shareDownloadedFile } from '../../../../api/modules/humanResources/payrollPeriods/download';
import { payrollPeriodsApi } from '../../../../api/modules/humanResources/payrollPeriods/services';
import type { PickedFile } from '../../../../api/upload';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import type { AdvanceImportResult } from './advanceTypes';

const t = dictionary.hr.payrollPeriods.advancesTab;
const tc = dictionary.hr.payrollPeriods.common;

// Web <input accept=".xlsx,.xls">.
const EXCEL_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
];

type Props = {
  payrollPeriodId: number;
  onClose: () => void;
  onImported: () => void;
};

export default function AdvancesUploadDialog({ payrollPeriodId, onClose, onImported }: Props) {
  const { palette } = useAppTheme();
  const [file, setFile] = useState<(PickedFile & { size?: number }) | null>(null);
  const [importResult, setImportResult] = useState<AdvanceImportResult | null>(null);
  const [notice, setNotice] = useState('');

  // ---- Template download ----
  const { mutate: downloadTemplate, isPending: isDownloading } = useMutation({
    mutationFn: async () => {
      const template = await payrollPeriodsApi.downloadAdvancesTemplate();
      // Web always names the download advance-payments-template.xlsx.
      await shareDownloadedFile({ ...template, filename: null }, 'advance-payments-template.xlsx');
    },
    onSuccess: () => setNotice(t.messages.templateDownloaded),
    onError: (error) => setNotice(getErrorMessage(error)),
  });

  // ---- Import ----
  const { mutate: importAdvances, isPending: isImporting } = useMutation({
    mutationFn: (picked: PickedFile) => payrollPeriodsApi.importAdvances(payrollPeriodId, picked),
    onSuccess: (response: any) => {
      const result: AdvanceImportResult = response.data || response;
      setImportResult(result);
      setFile(null);
      if (result.errors && result.errors.length > 0) {
        setNotice(
          t.messages.importWithErrors
            .replace('{message}', result.message)
            .replace('{count}', String(result.errors.length))
        );
      } else if (result.imported > 0) {
        setNotice(result.message || t.messages.imported);
      } else {
        setNotice(result.message || t.messages.noneImported);
      }
      if (result.imported > 0) onImported();
    },
    onError: (error) => setNotice(getErrorMessage(error)),
  });

  const pickFile = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: EXCEL_TYPES,
      copyToCacheDirectory: true,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    setFile({
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType || EXCEL_TYPES[0],
      size: asset.size,
    });
    setImportResult(null);
  };

  const hasErrors = (importResult?.errors || []).length > 0;

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onClose}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={t.uploadAdvances} />
            <Appbar.Action icon="close" accessibilityLabel={tc.close} onPress={onClose} />
          </Appbar.Header>
          {isDownloading || isImporting ? <ProgressBar indeterminate /> : null}

          <ScrollView contentContainerStyle={styles.content}>
            <View style={[styles.alert, { borderColor: palette.info }]}>
              <Text style={[styles.bold, { color: palette.textPrimary }]}>
                {t.upload.instructionsTitle}
              </Text>
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {t.upload.instructions}
              </Text>
            </View>

            <View
              style={[styles.dropZone, { borderColor: file ? palette.success : palette.divider }]}
            >
              <Icon
                source="file-outline"
                size={40}
                color={file ? palette.success : palette.textSecondary}
              />
              {file ? (
                <>
                  <Text style={[styles.fileName, { color: palette.success }]}>{file.name}</Text>
                  <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                    {`${((file.size ?? 0) / 1024).toFixed(1)} KB • ${t.upload.readyToUpload}`}
                  </Text>
                  <Button mode="outlined" textColor={palette.error} onPress={() => setFile(null)}>
                    {t.upload.removeFile}
                  </Button>
                </>
              ) : (
                <>
                  <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                    {t.upload.noFile}
                  </Text>
                  <Button mode="outlined" icon="upload" onPress={() => void pickFile()}>
                    {t.upload.selectFile}
                  </Button>
                </>
              )}
            </View>

            {!file ? (
              <Button
                mode="contained"
                icon="download"
                onPress={() => downloadTemplate()}
                disabled={isDownloading}
              >
                {isDownloading ? t.upload.downloading : t.upload.downloadTemplate}
              </Button>
            ) : (
              <Button
                mode="contained"
                icon="upload"
                buttonColor={palette.success}
                onPress={() => importAdvances(file)}
                disabled={isImporting}
              >
                {isImporting ? t.upload.uploading : t.upload.uploadAndImport}
              </Button>
            )}

            {importResult ? (
              <View style={[styles.alert, { borderColor: palette.divider, gap: 12 }]}>
                <View
                  style={[
                    styles.alert,
                    { borderColor: hasErrors ? palette.warning : palette.success },
                  ]}
                >
                  <Text style={{ color: palette.textPrimary }}>
                    {t.upload.importResult
                      .replace('{imported}', String(importResult.imported ?? 0))
                      .replace('{skipped}', String(importResult.skipped ?? 0))}
                  </Text>
                </View>
                {hasErrors ? (
                  <View style={styles.errors}>
                    <Text style={[styles.bold, { color: palette.textSecondary }]}>
                      {t.upload.skippedRows.replace('{count}', String(importResult.errors.length))}
                    </Text>
                    {importResult.errors.map((item, index) => (
                      <View key={`${item.row}-${index}`} style={styles.errorRow}>
                        <Text style={[styles.errorRowNo, { color: palette.warning }]}>
                          {`${item.row}.`}
                        </Text>
                        <Text style={[styles.flex, { color: palette.textPrimary }]}>
                          {item.error}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            ) : null}
          </ScrollView>

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={onClose}>{tc.close}</Button>
          </View>
        </SafeAreaView>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={4000}>
          {notice}
        </Snackbar>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 16 },
  bold: { fontFamily: fonts.semiBold },
  alert: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 4 },
  dropZone: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  fileName: { fontFamily: fonts.semiBold, fontSize: 16, textAlign: 'center' },
  errors: { gap: 6 },
  errorRow: { flexDirection: 'row', gap: 8 },
  errorRowNo: { width: 48 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', padding: 12, borderTopWidth: 1 },
});
