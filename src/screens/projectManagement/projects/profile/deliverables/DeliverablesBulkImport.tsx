// Port of live-repo projectManagement/projects/profile/deliverables/DeliverablesBulkImport.jsx:
// download the project's deliverables template (pre-filled with what the project already has) and
// upload the filled workbook, then see what was imported, skipped and why. Web downloads the
// template; mobile saves it and opens the share sheet. Web's file input becomes the document
// picker.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, Icon, ProgressBar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import { deliverablesApi } from '../../../../../api/modules/projectManagement/deliverables/services';
import type {
  DeliverablesImportResult,
  Project,
} from '../../../../../api/modules/projectManagement/types';
import type { PickedFile } from '../../../../../api/upload';
import { useAuth } from '../../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../../components/common/FullScreenDialog';
import { dictionary, format } from '../../../../../i18n';
import { shareExcel } from '../../../../../lib/files/share';
import { fonts, type Palette } from '../../../../../theme/palette';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { projectKeys } from '../../../projectQueries';

const t = dictionary.projectManagement.deliverables;
const b = t.bulkImport;
const tips = dictionary.tooltips;

// Web's file input accepts .xlsx and .xls.
const EXCEL_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
];

type ImportTab = 'download' | 'upload';

// The picked workbook, with its size for "12.3 KB • Ready to upload".
type SelectedFile = PickedFile & { size?: number };

// Web importDeliverables onSuccess: the snackbar that sums up the import.
function importNotice(response: DeliverablesImportResult) {
  const errors = response.errors ?? [];
  const imported = response.imported ?? 0;
  const message = response.message ?? '';

  if (errors.length > 0) {
    return format(b.errorsFound, { message, count: errors.length });
  }
  if (imported > 0 && response.skipped === 0) {
    return response.message || b.importedSuccess;
  }
  if (imported > 0 && (response.skipped ?? 0) > 0) {
    return format(b.importedSkipped, { message, imported, skipped: response.skipped ?? 0 });
  }
  return response.message || b.nothingImported;
}

type Props = {
  project: Pick<Project, 'id' | 'name'>;
  onClose: () => void;
};

export default function DeliverablesBulkImport({ project, onClose }: Props) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<ImportTab>('download');
  const [file, setFile] = useState<SelectedFile | null>(null);
  const [importResult, setImportResult] = useState<DeliverablesImportResult | null>(null);
  const [notice, setNotice] = useState('');

  // ---------- Template (web downloadTemplate) ----------
  const downloadMutation = useMutation({
    mutationFn: async () => {
      const workbook = await deliverablesApi.excelTemplate(project.id);
      await shareExcel(workbook, `${project.name ?? b.projectFallback} ${t.title}.xlsx`);
    },
    onSuccess: () => setNotice(b.templateDownloaded),
    onError: (error) => setNotice(getErrorMessage(error, b.somethingWentWrong)),
  });

  // ---------- Import (web importDeliverables) ----------
  const importMutation = useMutation({
    mutationFn: (picked: PickedFile) =>
      deliverablesApi.importExcel({ projectId: project.id, file: picked }),
    onSuccess: (response) => {
      setImportResult(response);
      setFile(null);
      void queryClient.invalidateQueries({
        queryKey: projectKeys.deliverableGroups(organizationId, project.id),
      });
      setNotice(importNotice(response));
    },
    onError: (error) => setNotice(getErrorMessage(error, b.somethingWentWrong)),
  });

  // ---------- Handlers ----------
  const pickFile = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: EXCEL_TYPES,
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.length) return;
    const asset = result.assets[0];
    setFile({
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType ?? EXCEL_TYPES[0],
      size: asset.size,
    });
    setImportResult(null);
  };

  // Web clears the last result when the Upload tab opens.
  const changeTab = (next: ImportTab) => {
    setTab(next);
    if (next === 'upload') setImportResult(null);
  };

  const reset = () => {
    setFile(null);
    setImportResult(null);
    setTab('download');
  };

  const busy = downloadMutation.isPending || importMutation.isPending;
  const resultErrors = importResult?.errors ?? [];
  const hasErrors = resultErrors.length > 0;
  const fileSize =
    file?.size !== undefined
      ? format(t.mobile.fileSize, { size: (file.size / 1024).toFixed(1) })
      : '';

  return (
    <FullScreenDialog
      title={b.title}
      closeLabel={tips.close}
      onDismiss={onClose}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
    >
      <Text style={{ color: palette.textSecondary }}>
        {format(b.intro, { project: project.name ?? '' })}
      </Text>

      {/* ---------- Tabs (web Tabs) ---------- */}
      <View style={styles.tabs} accessibilityRole="tablist">
        {(['download', 'upload'] as const).map((key) => {
          const selected = tab === key;
          const color = selected ? palette.primaryContrast : palette.primary;
          return (
            <Chip
              key={key}
              // Paper colours a named chip icon with the primary colour even on a selected
              // (primary) chip, so the icon is drawn here in the text's colour.
              icon={({ size }) => (
                <Icon
                  source={key === 'download' ? 'download-outline' : 'upload-outline'}
                  size={size}
                  color={color}
                />
              )}
              selected={selected}
              showSelectedCheck={false}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => changeTab(key)}
              style={selected ? { backgroundColor: palette.primary } : null}
              textStyle={selected ? { color: palette.primaryContrast } : null}
            >
              {key === 'download' ? b.downloadTemplate : b.uploadExcel}
            </Chip>
          );
        })}
      </View>

      <ProgressBar indeterminate visible={busy} />

      {tab === 'download' ? (
        // ---------- Download Template ----------
        <>
          <InfoAlert
            palette={palette}
            icon="file-document-outline"
            title={b.gettingStarted}
            text={b.gettingStartedText}
          />
          <View style={[styles.dropZone, { borderColor: palette.divider }]}>
            <View style={[styles.iconCircle, { backgroundColor: palette.background }]}>
              <Icon source="file-document-outline" size={32} color={palette.primary} />
            </View>
            <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>{b.templateName}</Text>
            <Text style={[styles.centered, { color: palette.textSecondary }]}>
              {b.templateDesc}
            </Text>
            <Button
              mode="contained"
              icon="download-outline"
              disabled={downloadMutation.isPending}
              onPress={() => downloadMutation.mutate()}
            >
              {downloadMutation.isPending ? b.downloading : b.downloadTemplate}
            </Button>
          </View>
        </>
      ) : (
        // ---------- Upload Excel ----------
        <>
          <InfoAlert
            palette={palette}
            icon="information-outline"
            title={b.uploadInstructions}
            text={b.uploadInstructionsText}
          />
          <View
            style={[styles.dropZone, { borderColor: file ? palette.success : palette.divider }]}
          >
            <View style={[styles.iconCircle, { backgroundColor: palette.background }]}>
              <Icon
                source="file-outline"
                size={32}
                color={file ? palette.success : palette.textSecondary}
              />
            </View>

            {file ? (
              <>
                <Text style={[styles.cardTitle, styles.centered, { color: palette.success }]}>
                  {file.name}
                </Text>
                <Text style={{ color: palette.textSecondary }}>
                  {fileSize ? `${fileSize} • ${b.readyToUpload}` : b.readyToUpload}
                </Text>
                <View style={styles.buttons}>
                  <Button
                    mode="outlined"
                    textColor={palette.error}
                    disabled={importMutation.isPending}
                    onPress={() => setFile(null)}
                  >
                    {b.removeFile}
                  </Button>
                  <Button
                    mode="contained"
                    icon="upload-outline"
                    disabled={importMutation.isPending}
                    onPress={() => importMutation.mutate(file)}
                  >
                    {importMutation.isPending ? b.uploading : b.uploadAndImport}
                  </Button>
                </View>
              </>
            ) : (
              <>
                <Text style={{ color: palette.textSecondary }}>{b.noFileSelected}</Text>
                <Button mode="outlined" icon="upload-outline" onPress={() => void pickFile()}>
                  {b.selectExcelFile}
                </Button>
              </>
            )}
          </View>

          {importResult ? (
            <View style={styles.result}>
              {/* Import summary */}
              <View
                style={[
                  styles.alert,
                  { borderColor: hasErrors ? palette.warning : palette.success },
                ]}
              >
                <View style={styles.alertHead}>
                  <Icon
                    source={hasErrors ? 'alert-circle-outline' : 'check-circle-outline'}
                    size={20}
                    color={hasErrors ? palette.warning : palette.success}
                  />
                  <Text style={[styles.alertTitle, { color: palette.textPrimary }]}>
                    {b.importSummary}
                  </Text>
                </View>
                <View style={styles.stats}>
                  <Stat
                    label={b.imported}
                    value={importResult.imported ?? 0}
                    color={palette.success}
                    palette={palette}
                  />
                  <Stat
                    label={b.skipped}
                    value={importResult.skipped ?? 0}
                    color={palette.warning}
                    palette={palette}
                  />
                  <Stat
                    label={b.errors}
                    value={resultErrors.length}
                    color={palette.error}
                    palette={palette}
                  />
                  <Stat
                    label={b.totalProcessed}
                    value={(importResult.imported ?? 0) + (importResult.skipped ?? 0)}
                    color={palette.textPrimary}
                    palette={palette}
                  />
                </View>
                {importResult.message ? (
                  <Text style={{ color: palette.textSecondary }}>{importResult.message}</Text>
                ) : null}
              </View>

              {/* Skipped rows */}
              {hasErrors ? (
                <View style={styles.result}>
                  <View style={styles.alertHead}>
                    <Icon source="alert-circle-outline" size={18} color={palette.warning} />
                    <Text style={[styles.alertTitle, { color: palette.textSecondary }]}>
                      {format(resultErrors.length > 1 ? b.skippedRowsMany : b.skippedRowsOne, {
                        count: resultErrors.length,
                      })}
                    </Text>
                  </View>
                  <View style={[styles.errorTable, { borderColor: palette.warning }]}>
                    <View style={[styles.errorRow, { borderColor: palette.divider }]}>
                      <Text style={[styles.rowNo, styles.bold, { color: palette.textPrimary }]}>
                        {b.rowNo}
                      </Text>
                      <Text style={[styles.flex, styles.bold, { color: palette.textPrimary }]}>
                        {b.errorDescription}
                      </Text>
                    </View>
                    {resultErrors.map((item, index) => (
                      <View
                        key={`${item.row}-${index}`}
                        style={[styles.errorRow, { borderColor: palette.divider }]}
                      >
                        <Text style={[styles.rowNo, { color: palette.warning }]}>
                          {`${item.row ?? ''}.`}
                        </Text>
                        <Text style={[styles.flex, { color: palette.textPrimary }]}>
                          {item.error}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}

              {!hasErrors && (importResult.imported ?? 0) > 0 ? (
                <View style={[styles.alert, { borderColor: palette.success }]}>
                  <Text style={{ color: palette.textPrimary }}>
                    {format(
                      (importResult.imported ?? 0) > 1 ? b.allImportedMany : b.allImportedOne,
                      { count: importResult.imported ?? 0 }
                    )}
                  </Text>
                </View>
              ) : null}

              <Button
                mode="outlined"
                icon="refresh"
                compact
                style={styles.startButton}
                onPress={reset}
              >
                {b.importAnother}
              </Button>
            </View>
          ) : null}
        </>
      )}
    </FullScreenDialog>
  );
}

// Web <Alert severity="info"> with a bold heading.
function InfoAlert({
  palette,
  icon,
  title,
  text,
}: {
  palette: Palette;
  icon: string;
  title: string;
  text: string;
}) {
  return (
    <View style={[styles.alert, { borderColor: palette.info }]}>
      <View style={styles.alertHead}>
        <Icon source={icon} size={20} color={palette.info} />
        <Text style={[styles.alertTitle, { color: palette.textPrimary }]}>{title}</Text>
      </View>
      <Text style={{ color: palette.textSecondary }}>{text}</Text>
    </View>
  );
}

// One figure of the import summary.
function Stat({
  label,
  value,
  color,
  palette,
}: {
  label: string;
  value: number;
  color: string;
  palette: Palette;
}) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={[styles.statLabel, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  alert: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 6 },
  alertHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  alertTitle: { fontFamily: fonts.semiBold, flexShrink: 1 },
  dropZone: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontFamily: fonts.semiBold, fontSize: 17 },
  centered: { textAlign: 'center' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
  result: { gap: 12 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  stat: { flexBasis: '50%', gap: 2 },
  statLabel: { fontSize: 12 },
  statValue: { fontFamily: fonts.bold, fontSize: 18 },
  errorTable: { borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  errorRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowNo: { width: 72 },
  bold: { fontFamily: fonts.bold, fontSize: 12 },
  startButton: { alignSelf: 'flex-start' },
});
