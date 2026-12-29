import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../../api/client';
import {
  employeeAllowancesApi,
  type BulkUploadResponse,
} from '../../../../../api/modules/humanResources/employeeAllowances/services';
import type { PickedFile } from '../../../../../api/upload';
import { useAuth } from '../../../../../auth/AuthProvider';
import { dictionary } from '../../../../../i18n';
import { shareExcel } from '../../../../../lib/files/share';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import HrDecisionDialog from '../../../HrDecisionDialog';

const t = dictionary.hr.employeeAllowances.bulkUpload;
const somethingWentWrong = dictionary.hr.profileSectionsCommon.somethingWentWrong;

// Web <input accept=".xlsx,.xls">.
const EXCEL_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
];

/**
 * Port of live-repo employees/profile/employeeAllowances/EmployeeAllowanceBulkUploadDialog.tsx.
 * Download the standing-allowance Excel template, fill it for many employees, and upload it
 * back. Rows are validated individually; row-level problems are listed so only those rows need
 * fixing and re-uploading. Web opens it from the employees list action tail (EmployeeActionTail).
 */
export function EmployeeAllowanceBulkUploadDialog({ onClose }: { onClose: () => void }) {
  const { authOrganization } = useAuth();
  const { palette } = useAppTheme();
  const queryClient = useQueryClient();
  const [file, setFile] = useState<PickedFile | null>(null);
  const [result, setResult] = useState<BulkUploadResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  // ---- Template download ----
  // Mobile: web saves the file through an <a download> link; the phone opens the share sheet.
  const download = useMutation({
    mutationFn: employeeAllowancesApi.downloadTemplate,
    onSuccess: (buffer) => shareExcel(buffer, 'employee-allowances-template.xlsx'),
    onError: (error) => setErrorMessage(getErrorMessage(error, somethingWentWrong)),
  });

  // ---- Upload ----
  const upload = useMutation({
    mutationFn: employeeAllowancesApi.importExcel,
    onSuccess: (response) => {
      setResult(response);
      void queryClient.invalidateQueries({
        queryKey: ['humanResources', authOrganization?.organization.id, 'employeeAllowances'],
      });
    },
    onError: (error) => setErrorMessage(getErrorMessage(error, somethingWentWrong)),
  });

  const pickFile = async () => {
    const picked = await DocumentPicker.getDocumentAsync({
      type: EXCEL_TYPES,
      copyToCacheDirectory: true,
    });
    if (picked.canceled) return;
    const asset = picked.assets[0];
    setFile({ uri: asset.uri, name: asset.name, type: asset.mimeType ?? EXCEL_TYPES[0] });
    setResult(null);
  };

  const rowErrors = result?.errors ?? [];

  return (
    <HrDecisionDialog
      title={t.title}
      cancelLabel={t.close}
      submitting={upload.isPending}
      errorMessage={errorMessage}
      onErrorDismiss={() => setErrorMessage('')}
      onDismiss={onClose}
      actions={[
        {
          label: t.upload,
          color: palette.primary,
          disabled: !file,
          onPress: () => file && upload.mutate(file),
        },
      ]}
    >
      <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
        {t.intro}
      </Text>
      <View style={styles.start}>
        <Button
          mode="outlined"
          icon="download"
          loading={download.isPending}
          disabled={download.isPending}
          onPress={() => download.mutate()}
        >
          {t.downloadTemplate}
        </Button>
      </View>
      <View style={styles.start}>
        <Button mode="outlined" icon="file-excel-outline" onPress={() => void pickFile()}>
          {file ? file.name : t.selectFile}
        </Button>
      </View>

      {result ? (
        <>
          <View
            style={[
              styles.alert,
              { borderColor: rowErrors.length ? palette.warning : palette.success },
            ]}
          >
            <Text style={{ color: palette.textPrimary }}>{result.message}</Text>
          </View>
          {rowErrors.map((item, index) => (
            <Text key={index} variant="bodyMedium" style={{ color: palette.textPrimary }}>
              {t.rowError.replace('{row}', String(item.row)).replace('{error}', item.error)}
            </Text>
          ))}
        </>
      ) : null}
    </HrDecisionDialog>
  );
}

const styles = StyleSheet.create({
  start: { alignItems: 'flex-start' },
  alert: { borderWidth: 1, borderLeftWidth: 4, borderRadius: 8, padding: 12 },
});
