// Port of live-repo assets/register/AssetImportDialogContent.tsx: download the opening-balance
// template, choose a filled workbook (.xlsx or .xls), optionally post a capitalization journal
// against a credit ledger, upload, then read web's summary (imported, skipped, errors) and the
// rows it skipped. Web downloads the template; mobile saves it and opens the share sheet. Web's
// file input becomes the document picker.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Icon, ProgressBar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import {
  assetRegisterApi,
  type AssetImportResult,
} from '../../../../api/modules/assets/register/services';
import type { PickedFile } from '../../../../api/upload';
import { useAuth } from '../../../../auth/AuthProvider';
import FullScreenDialog from '../../../../components/common/FullScreenDialog';
import InlineAlert from '../../../../components/common/InlineAlert';
import LedgerSelect from '../../../../components/form/LedgerSelect';
import { dictionary } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { invalidateAssetRegister } from '../shared/assetRegisterShared';
import { CheckboxRow } from '../shared/AssetFormParts';

const t = dictionary.assets.register;
const i = t.import;

// Web's file input accepts .xlsx and .xls.
const EXCEL_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
];

export default function AssetImportDialog({ onClose }: { onClose: () => void }) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [file, setFile] = useState<PickedFile | null>(null);
  const [result, setResult] = useState<AssetImportResult | null>(null);
  const [postJournal, setPostJournal] = useState(false);
  const [creditLedgerId, setCreditLedgerId] = useState<number | null>(null);
  const [notice, setNotice] = useState('');

  // ---------- Template (web downloadTemplate) ----------
  const downloadTemplate = useMutation({
    mutationFn: async () => {
      const workbook = await assetRegisterApi.importTemplate();
      await shareExcel(workbook, `${t.mobile.templateFileName}.xlsx`);
    },
    // Web's BFF answers a failed template with this text, whatever the backend said.
    onError: (error) => setNotice(getErrorMessage(error, t.mobile.templateFailed)),
  });

  // ---------- Import (web importAssets) ----------
  const importAssets = useMutation({
    mutationFn: (selected: PickedFile) =>
      assetRegisterApi.bulkImport({
        assets_excel: selected,
        post_journal: postJournal ? '1' : '0',
        ...(postJournal && creditLedgerId ? { credit_ledger_id: String(creditLedgerId) } : {}),
      }),
    onSuccess: (response) => {
      setResult(response);
      setFile(null);
      invalidateAssetRegister(queryClient, organizationId);
      // Web shows the server's message (as a warning when rows were skipped).
      if (response?.message) setNotice(response.message);
    },
    onError: (error) => setNotice(getErrorMessage(error, dictionary.masters.common.failed)),
  });

  const pickFile = async () => {
    const picked = await DocumentPicker.getDocumentAsync({
      type: EXCEL_TYPES,
      copyToCacheDirectory: true,
    });
    if (picked.canceled || !picked.assets?.length) return;
    const document = picked.assets[0];
    setFile({
      uri: document.uri,
      name: document.name,
      type: document.mimeType ?? EXCEL_TYPES[0],
    });
    // Web clears the last result when another file is chosen.
    setResult(null);
  };

  const busy = downloadTemplate.isPending || importAssets.isPending;
  const rowErrors = result?.errors ?? [];
  const hasErrors = rowErrors.length > 0;

  return (
    <FullScreenDialog
      title={i.title}
      closeLabel={t.form.buttons.cancel}
      onDismiss={onClose}
      notice={notice}
      onNoticeDismiss={() => setNotice('')}
      footer={<Button onPress={onClose}>{t.form.buttons.cancel}</Button>}
    >
      <Text style={{ color: palette.textSecondary }}>{i.description}</Text>

      <ProgressBar indeterminate visible={busy} color={palette.primary} />

      <Button
        mode="outlined"
        icon="download-outline"
        disabled={downloadTemplate.isPending}
        onPress={() => downloadTemplate.mutate()}
      >
        {downloadTemplate.isPending ? i.downloading : i.downloadTemplate}
      </Button>

      <InlineAlert severity="info">{i.uploadInstructions}</InlineAlert>

      {/* ---------- Capitalization journal ---------- */}
      <View>
        <CheckboxRow
          label={i.postJournal}
          checked={postJournal}
          onToggle={() => setPostJournal((current) => !current)}
        />
        <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
          {i.postJournalHelp}
        </Text>
        {postJournal ? (
          <View style={styles.ledger}>
            <LedgerSelect
              label={t.form.labels.creditLedger}
              value={creditLedgerId}
              onChange={(ledger) => setCreditLedgerId(ledger?.id ?? null)}
            />
          </View>
        ) : null}
      </View>

      {/* ---------- The workbook ---------- */}
      {file ? (
        <View style={[styles.fileBox, { borderColor: palette.divider }]}>
          <View style={styles.fileName}>
            <Icon source="file-excel" size={22} color={palette.success} />
            <Text style={[styles.flex, { color: palette.textPrimary }]}>{file.name}</Text>
          </View>
          <View style={styles.buttons}>
            <Button textColor={palette.error} onPress={() => setFile(null)}>
              {i.removeFile}
            </Button>
            <Button
              mode="contained"
              icon="upload-outline"
              disabled={importAssets.isPending || (postJournal && !creditLedgerId)}
              onPress={() => importAssets.mutate(file)}
            >
              {importAssets.isPending ? i.importing : i.uploadAndImport}
            </Button>
          </View>
        </View>
      ) : (
        <Button mode="outlined" icon="upload-outline" onPress={() => void pickFile()}>
          {i.selectFile}
        </Button>
      )}

      {/* ---------- Result (web: an Alert with three counts, then the skipped rows) ---------- */}
      {result ? (
        <View style={styles.result}>
          <View
            accessibilityRole="summary"
            style={[styles.summary, { borderColor: hasErrors ? palette.warning : palette.success }]}
          >
            <View style={styles.summaryHead}>
              <Icon
                source={hasErrors ? 'alert-outline' : 'check-circle-outline'}
                size={20}
                color={hasErrors ? palette.warning : palette.success}
              />
              <Text style={[styles.bold, { color: palette.textPrimary }]}>{i.summary}</Text>
            </View>
            <View style={styles.stats}>
              <Stat label={i.imported} value={result.imported ?? 0} color={palette.success} />
              <Stat label={i.skipped} value={result.skipped ?? 0} color={palette.warning} />
              <Stat label={i.errors} value={rowErrors.length} color={palette.error} />
            </View>
          </View>

          {hasErrors ? (
            <View style={[styles.errorList, { borderColor: palette.divider }]}>
              {rowErrors.map((item, index) => (
                <View
                  // Web keys the rows by position too.
                  key={index}
                  style={[
                    styles.errorRow,
                    index > 0 ? { borderTopWidth: 1, borderColor: palette.divider } : null,
                  ]}
                >
                  <Icon source="alert-circle-outline" size={18} color={palette.warning} />
                  <Text style={[styles.flex, { color: palette.textPrimary }]}>
                    <Text style={styles.bold}>{`${i.rowErrorsHeader} ${item.row}:`}</Text>
                    {` ${item.error}`}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}
    </FullScreenDialog>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text variant="labelSmall" style={{ color: palette.textSecondary }}>
        {label}
      </Text>
      <Text variant="titleLarge" style={[styles.bold, { color }]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontFamily: fonts.semiBold },
  ledger: { marginTop: 8 },
  fileBox: { borderWidth: 1, borderRadius: 10, padding: 12, gap: 8 },
  fileName: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 },
  result: { gap: 12 },
  summary: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 8 },
  summaryHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stats: { flexDirection: 'row' },
  stat: { flex: 1, gap: 2 },
  errorList: { borderWidth: 1, borderRadius: 8 },
  errorRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 8 },
});
