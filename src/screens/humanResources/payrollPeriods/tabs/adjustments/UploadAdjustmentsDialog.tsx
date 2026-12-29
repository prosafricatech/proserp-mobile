// Port of the "Upload Adjustments" dialog inside live-repo PayrollPeriodAdjustmentsTab.
import { useMutation } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Icon, Text } from 'react-native-paper';
import { shareDownloadedFile } from '../../../../../api/modules/humanResources/payrollPeriods/download';
import { payrollPeriodsApi } from '../../../../../api/modules/humanResources/payrollPeriods/services';
import type { PickedFile } from '../../../../../api/upload';
import { dictionary } from '../../../../../i18n';
import { fonts } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { InfoPanel, PeriodDialog } from './AdjustmentControls';
import { apiErrorMessage, type ImportResult } from './types';

const t = dictionary.hr.payrollPeriods;
const up = t.adjustmentsTab.upload;
const msg = t.adjustmentsTab.messages;

// Web <input accept='.xlsx,.xls'>.
const EXCEL_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
];

type Props = {
  payrollPeriodId: number;
  onDismiss: () => void;
  onImported: () => void;
};

export default function UploadAdjustmentsDialog({ payrollPeriodId, onDismiss, onImported }: Props) {
  const { palette } = useAppTheme();
  const [file, setFile] = useState<(PickedFile & { size: number }) | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [message, setMessage] = useState('');

  // ---- Download template ----
  const downloadMutation = useMutation({
    mutationFn: payrollPeriodsApi.downloadAdjustmentTemplate,
    onSuccess: async (downloaded) => {
      // Mobile: the share sheet replaces web's hidden download link.
      await shareDownloadedFile(downloaded, 'payroll-adjustments-template.xlsx');
      setMessage(msg.templateDownloaded);
    },
    onError: (error) => setMessage(apiErrorMessage(error)),
  });

  // ---- Upload & import ----
  const importMutation = useMutation({
    mutationFn: (picked: PickedFile) =>
      payrollPeriodsApi.importAdjustments(payrollPeriodId, picked),
    onSuccess: (response: any) => {
      const result: ImportResult = response?.data || response;
      setImportResult(result);
      setFile(null);
      if (result.errors && result.errors.length > 0) {
        setMessage(
          msg.errorsFound
            .replace('{message}', String(result.message))
            .replace('{count}', String(result.errors.length))
        );
      } else if (result.imported > 0 && result.skipped === 0) {
        setMessage(result.message || msg.importSuccess);
      } else if (result.imported > 0 && result.skipped > 0) {
        setMessage(
          msg.importedSkipped
            .replace('{message}', String(result.message))
            .replace('{imported}', String(result.imported))
            .replace('{skipped}', String(result.skipped))
        );
      } else {
        setMessage(result.message || msg.noneImported);
      }
      // Any imported row changes what the Allowances/Deductions lists show.
      if (result.imported > 0) onImported();
    },
    onError: (error) => setMessage(apiErrorMessage(error)),
  });

  const pickFile = async () => {
    const picked = await DocumentPicker.getDocumentAsync({
      type: EXCEL_TYPES,
      copyToCacheDirectory: true,
    });
    if (picked.canceled) return;
    const asset = picked.assets[0];
    setFile({
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType || EXCEL_TYPES[0],
      size: asset.size ?? 0,
    });
    setImportResult(null);
  };

  const hasErrors = (importResult?.errors || []).length > 0;

  return (
    <PeriodDialog
      title={up.title}
      closeLabel={t.common.close}
      progress={downloadMutation.isPending || importMutation.isPending}
      message={message}
      onMessageDismiss={() => setMessage('')}
      onDismiss={onDismiss}
    >
      <InfoPanel title={up.instructionsTitle}>{up.instructions}</InfoPanel>

      {/* ---- File drop zone ---- */}
      <View
        style={[
          styles.dropZone,
          { borderColor: file ? palette.success : palette.divider, backgroundColor: palette.paper },
        ]}
      >
        <Icon
          source="file-outline"
          size={32}
          color={file ? palette.success : palette.textSecondary}
        />
        {file ? (
          <>
            <Text style={[styles.fileName, { color: palette.success }]}>{file.name}</Text>
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {up.readyToUpload.replace('{size}', (file.size / 1024).toFixed(1))}
            </Text>
            <Button mode="outlined" textColor={palette.error} onPress={() => setFile(null)}>
              {up.removeFile}
            </Button>
          </>
        ) : (
          <>
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {up.noFile}
            </Text>
            <Button mode="outlined" icon="upload" onPress={pickFile}>
              {up.selectFile}
            </Button>
          </>
        )}
      </View>

      {!file ? (
        <Button
          mode="contained"
          icon="download"
          disabled={downloadMutation.isPending}
          onPress={() => downloadMutation.mutate()}
        >
          {downloadMutation.isPending ? up.downloading : up.downloadTemplate}
        </Button>
      ) : (
        <Button
          mode="contained"
          icon="upload"
          buttonColor={palette.success}
          disabled={importMutation.isPending}
          onPress={() => importMutation.mutate(file)}
        >
          {importMutation.isPending ? up.uploading : up.uploadImport}
        </Button>
      )}

      {/* ---- Import result ---- */}
      {importResult ? (
        <View style={styles.result}>
          <InfoPanel severity={hasErrors ? 'warning' : 'success'} title={up.importSummary}>
            <View style={styles.counts}>
              <Count
                label={up.imported}
                value={importResult.imported ?? 0}
                color={palette.success}
              />
              <Count label={up.skipped} value={importResult.skipped ?? 0} color={palette.warning} />
              <Count
                label={up.errors}
                value={importResult.errors?.length ?? 0}
                color={palette.error}
              />
            </View>
            {importResult.message ? (
              <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
                {importResult.message}
              </Text>
            ) : null}
          </InfoPanel>

          {hasErrors ? (
            <View style={[styles.errors, { borderColor: palette.warning }]}>
              <Text style={[styles.fileName, { color: palette.textSecondary }]}>
                {up.skippedRows.replace('{count}', String(importResult.errors.length))}
              </Text>
              <View style={styles.errorRow}>
                <Text style={[styles.rowNo, styles.head]}>{up.rowNo}</Text>
                <Text style={[styles.flex, styles.head]}>{up.errorDescription}</Text>
              </View>
              {importResult.errors.map((item, index) => (
                <View key={`${item.row}-${index}`} style={styles.errorRow}>
                  <Text style={[styles.rowNo, { color: palette.warning }]}>{`${item.row}.`}</Text>
                  <Text style={[styles.flex, { color: palette.textPrimary }]}>
                    {item.error || item.message}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {!hasErrors && importResult.imported > 0 ? (
            <InfoPanel severity="success">
              {`✅ ${up.allImported.replace('{count}', String(importResult.imported))}`}
            </InfoPanel>
          ) : null}
        </View>
      ) : null}
    </PeriodDialog>
  );
}

function Count({ label, value, color }: { label: string; value: number; color: string }) {
  const { palette } = useAppTheme();
  return (
    <View>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={[styles.count, { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  dropZone: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  fileName: { fontFamily: fonts.semiBold },
  result: { gap: 12 },
  counts: { flexDirection: 'row', gap: 24, marginVertical: 6 },
  count: { fontFamily: fonts.bold, fontSize: 18 },
  errors: { borderWidth: 1, borderRadius: 8, padding: 10, gap: 6 },
  errorRow: { flexDirection: 'row', gap: 8 },
  rowNo: { width: 64 },
  head: { fontFamily: fonts.bold, fontSize: 12 },
});
