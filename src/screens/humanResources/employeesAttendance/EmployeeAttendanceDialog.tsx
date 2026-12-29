import { useMutation, useQueryClient } from '@tanstack/react-query';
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
  SegmentedButtons,
  Surface,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getErrorMessage } from '../../../api/client';
import {
  employeesAttendanceApi,
  type EmployeeAttendanceImportResult,
} from '../../../api/modules/humanResources/employeesAttendance/services';
import type { PickedFile } from '../../../api/upload';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';
import { shareExcel } from '../../../lib/files/share';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

const t = dictionary.hr.employeesAttendance.dialog;

const EXCEL_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
];

export type AttendanceFeedback = { message: string; tone: 'success' | 'warning' | 'error' };

type SelectedFile = PickedFile & { size?: number };

type Props = {
  onClose: () => void;
  onFeedback: (feedback: AttendanceFeedback) => void;
};

// Port of live-repo employeesAttendance/EmployeeAttendanceDialog.tsx: download the import
// template, or upload a filled Excel file and show the import summary.
export default function EmployeeAttendanceDialog({ onClose, onFeedback }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const queryClient = useQueryClient();
  const [tabValue, setTabValue] = useState<'download' | 'upload'>('download');
  const [file, setFile] = useState<SelectedFile | null>(null);
  const [importResult, setImportResult] = useState<EmployeeAttendanceImportResult | null>(null);

  // ===== Mutations =====

  // Mobile: web saves the blob through a download link; the phone opens the share sheet.
  const { mutate: downloadTemplate, isPending: isDownloading } = useMutation({
    mutationFn: async () =>
      shareExcel(
        await employeesAttendanceApi.downloadTemplate(),
        'employees-attendance-template.xlsx'
      ),
    onSuccess: () => onFeedback({ message: t.messages.templateDownloaded, tone: 'success' }),
    onError: (error) => onFeedback({ message: getErrorMessage(error), tone: 'error' }),
  });

  const { mutate: importExcel, isPending: isImporting } = useMutation({
    mutationFn: employeesAttendanceApi.importExcel,
    onSuccess: (response) => {
      setImportResult(response);
      // WEB-QUIRK kept: web invalidates the list on every import reply, even one with errors.
      queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'employeesAttendance'],
      });

      const imported = response.imported ?? 0;
      const skipped = response.skipped ?? 0;
      if (response.errors && response.errors.length > 0) {
        onFeedback({
          message: t.messages.importErrors
            .replace('{message}', String(response.message))
            .replace('{count}', String(response.errors.length)),
          tone: 'warning',
        });
      } else if (imported > 0 && skipped === 0) {
        onFeedback({
          message: response.message || t.messages.importedSuccessfully,
          tone: 'success',
        });
        onClose();
      } else if (imported > 0 && skipped > 0) {
        onFeedback({
          message: t.messages.importedAndSkipped
            .replace('{message}', String(response.message))
            .replace('{imported}', String(imported))
            .replace('{skipped}', String(skipped)),
          tone: 'warning',
        });
      } else {
        onFeedback({ message: response.message || t.messages.noneImported, tone: 'error' });
      }
    },
    onError: (error) => onFeedback({ message: getErrorMessage(error), tone: 'error' }),
  });

  // ===== Handlers =====

  const busy = isImporting || isDownloading;

  const handleClose = () => {
    if (!busy) onClose();
  };

  const handleTabChange = (value: string) => {
    const next = value as 'download' | 'upload';
    setTabValue(next);
    if (next === 'upload') setImportResult(null);
  };

  // Mobile: web's <input type="file" accept=".xlsx,.xls"> becomes the document picker.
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
      type: asset.mimeType ?? EXCEL_TYPES[0],
      size: asset.size,
    });
    setImportResult(null);
  };

  // ===== Render =====

  const errors = importResult?.errors ?? [];

  return (
    <Portal>
      <Modal
        visible
        // Web's Dialog onClose (backdrop/Escape) closes without the busy guard the Close
        // button has; Android back behaves the same here.
        onDismiss={onClose}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={t.title} titleStyle={styles.title} />
          </Appbar.Header>

          <ScrollView contentContainerStyle={styles.content}>
            <SegmentedButtons
              value={tabValue}
              onValueChange={handleTabChange}
              buttons={[
                { value: 'download', label: t.tabs.downloadTemplate, icon: 'download-outline' },
                { value: 'upload', label: t.tabs.uploadExcel, icon: 'upload-outline' },
              ]}
            />

            {busy ? <ProgressBar indeterminate style={styles.progress} /> : null}

            {tabValue === 'download' ? (
              <View style={styles.panel}>
                <InfoBox title={t.gettingStarted} body={t.gettingStartedText} />
                <Surface mode="flat" style={[styles.dropZone, { borderColor: palette.divider }]}>
                  <View style={[styles.iconCircle, { backgroundColor: `${palette.primary}14` }]}>
                    <Icon source="file-document-outline" size={32} color={palette.primary} />
                  </View>
                  <Text style={[styles.zoneTitle, { color: palette.textPrimary }]}>
                    {t.templateTitle}
                  </Text>
                  <Text style={[styles.center, { color: palette.textSecondary }]}>
                    {t.templateDescription}
                  </Text>
                </Surface>
              </View>
            ) : (
              <View style={styles.panel}>
                <InfoBox title={t.uploadInstructions} body={t.uploadInstructionsText} />
                <Surface
                  mode="flat"
                  style={[
                    styles.dropZone,
                    { borderColor: file ? palette.success : palette.divider },
                  ]}
                >
                  <View
                    style={[
                      styles.iconCircle,
                      {
                        backgroundColor: file
                          ? `${palette.success}14`
                          : `${palette.textSecondary}0A`,
                      },
                    ]}
                  >
                    <Icon
                      source="file-outline"
                      size={32}
                      color={file ? palette.success : palette.textSecondary}
                    />
                  </View>
                  {file ? (
                    <>
                      <Text style={[styles.zoneTitle, { color: palette.success }]}>
                        {file.name}
                      </Text>
                      <Text style={{ color: palette.textSecondary }}>
                        {t.readyToUpload.replace('{size}', ((file.size ?? 0) / 1024).toFixed(1))}
                      </Text>
                      <Button
                        mode="outlined"
                        textColor={palette.error}
                        style={{ borderColor: palette.error }}
                        onPress={() => setFile(null)}
                      >
                        {t.removeFile}
                      </Button>
                    </>
                  ) : (
                    <>
                      <Text style={{ color: palette.textSecondary }}>{t.noFileSelected}</Text>
                      <Button mode="outlined" icon="upload-outline" onPress={() => void pickFile()}>
                        {t.selectExcelFile}
                      </Button>
                    </>
                  )}
                </Surface>

                {importResult ? <ImportSummary result={importResult} errors={errors} /> : null}
              </View>
            )}
          </ScrollView>

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button mode="outlined" onPress={handleClose} disabled={busy}>
              {t.buttons.close}
            </Button>
            {tabValue === 'download' ? (
              <Button
                mode="contained"
                icon="download-outline"
                onPress={() => downloadTemplate()}
                disabled={isDownloading}
              >
                {isDownloading ? t.buttons.downloading : t.buttons.downloadTemplate}
              </Button>
            ) : null}
            {file && tabValue === 'upload' ? (
              <Button
                mode="contained"
                icon="upload-outline"
                onPress={() => importExcel(file)}
                disabled={isImporting}
              >
                {isImporting ? t.buttons.uploading : t.buttons.uploadAndImport}
              </Button>
            ) : null}
          </View>
        </SafeAreaView>
      </Modal>
    </Portal>
  );
}

function InfoBox({ title, body }: { title: string; body: string }) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.infoBox, { backgroundColor: `${palette.info}1A` }]}>
      <Icon source="information-outline" size={20} color={palette.info} />
      <View style={styles.flex}>
        <Text style={[styles.infoTitle, { color: palette.textPrimary }]}>{title}</Text>
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {body}
        </Text>
      </View>
    </View>
  );
}

function ImportSummary({
  result,
  errors,
}: {
  result: EmployeeAttendanceImportResult;
  errors: NonNullable<EmployeeAttendanceImportResult['errors']>;
}) {
  const { palette } = useAppTheme();
  const hasErrors = errors.length > 0;
  const imported = result.imported ?? 0;
  const skipped = result.skipped ?? 0;

  const stat = (label: string, value: number, color: string) => (
    <View style={styles.stat}>
      <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </View>
  );

  return (
    <Surface mode="flat" style={[styles.summary, { borderColor: palette.divider }]}>
      <View
        style={[
          styles.summaryAlert,
          { borderColor: hasErrors ? palette.warning : palette.success },
        ]}
      >
        <View style={styles.summaryHeader}>
          <Icon
            source={hasErrors ? 'alert-circle-outline' : 'check-circle-outline'}
            size={20}
            color={hasErrors ? palette.warning : palette.success}
          />
          <Text style={{ color: palette.primary }}>{t.importSummary}</Text>
        </View>
        <View style={styles.stats}>
          {stat(t.imported, imported, palette.success)}
          {stat(t.skipped, skipped, palette.warning)}
          {stat(t.errors, errors.length, palette.error)}
          {stat(t.totalProcessed, imported + skipped, palette.textPrimary)}
        </View>
        {result.message ? (
          <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
            {result.message}
          </Text>
        ) : null}
      </View>

      {hasErrors ? (
        <View style={styles.panel}>
          <View style={styles.summaryHeader}>
            <Icon source="alert-circle-outline" size={18} color={palette.warning} />
            <Text style={[styles.infoTitle, { color: palette.textSecondary }]}>
              {t.skippedRows.replace('{count}', String(errors.length))}
            </Text>
          </View>
          <View style={[styles.errorTable, { borderColor: `${palette.warning}33` }]}>
            <View style={[styles.errorRow, { backgroundColor: `${palette.warning}14` }]}>
              <Text style={[styles.rowNo, styles.headCell, { color: palette.textSecondary }]}>
                {t.rowNo}
              </Text>
              <Text style={[styles.flex, styles.headCell, { color: palette.textSecondary }]}>
                {t.errorDescription}
              </Text>
            </View>
            {errors.map((item, index) => (
              <View key={`${item.row}-${index}`} style={styles.errorRow}>
                <Text style={[styles.rowNo, { color: palette.warning }]}>{`${item.row}.`}</Text>
                <View style={styles.flex}>
                  <Text style={{ color: palette.textPrimary }}>{item.error || item.message}</Text>
                  {item.rowData ? (
                    <Text style={[styles.rowData, { color: palette.textSecondary }]}>
                      {t.rowData.replace('{data}', JSON.stringify(item.rowData))}
                    </Text>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
          <View style={[styles.tip, { backgroundColor: `${palette.info}0F` }]}>
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              <Text style={styles.bold}>{t.tipLabel}</Text> {t.tipText}
            </Text>
          </View>
        </View>
      ) : null}

      {!hasErrors && imported > 0 ? (
        <View style={[styles.infoBox, { backgroundColor: `${palette.success}1A` }]}>
          <Text style={{ color: palette.textPrimary }}>
            {t.allImported.replace('{count}', String(imported))}
          </Text>
        </View>
      ) : null}
    </Surface>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  title: { fontFamily: fonts.semiBold, textAlign: 'center' },
  content: { padding: 16, gap: 16 },
  progress: { borderRadius: 4 },
  panel: { gap: 16 },
  infoBox: { flexDirection: 'row', gap: 10, padding: 12, borderRadius: 10 },
  infoTitle: { fontFamily: fonts.semiBold, marginBottom: 2 },
  dropZone: {
    alignItems: 'center',
    gap: 12,
    padding: 24,
    borderRadius: 10,
    borderWidth: 2,
    borderStyle: 'dashed',
    backgroundColor: 'transparent',
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoneTitle: { fontFamily: fonts.semiBold, fontSize: 17, textAlign: 'center' },
  center: { textAlign: 'center' },
  summary: {
    padding: 12,
    gap: 16,
    borderRadius: 10,
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
  summaryAlert: { gap: 8, padding: 12, borderRadius: 10, borderWidth: 1 },
  summaryHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 20 },
  stat: { minWidth: 64 },
  statValue: { fontFamily: fonts.bold, fontSize: 18 },
  errorTable: { borderWidth: 1, borderRadius: 6, overflow: 'hidden' },
  errorRow: { flexDirection: 'row', gap: 8, padding: 10 },
  rowNo: { width: 64 },
  headCell: { fontFamily: fonts.bold, fontSize: 12 },
  rowData: { fontFamily: 'monospace', fontSize: 11, marginTop: 4 },
  tip: { padding: 10, borderRadius: 6 },
  bold: { fontFamily: fonts.bold },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
});
