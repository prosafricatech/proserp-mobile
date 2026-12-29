import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  Appbar,
  Button,
  Divider,
  Icon,
  IconButton,
  Modal,
  Portal,
  ProgressBar,
  SegmentedButtons,
  Snackbar,
  Switch,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getErrorMessage } from '../../../../api/client';
import {
  employeesApi,
  type EmployeesImportResult,
  type OnboardingContribution,
  type OnboardingDeduction,
  type OnboardingLeaveAllocation,
} from '../../../../api/modules/humanResources/employees/services';
import type { PickedFile } from '../../../../api/upload';
import { useAuth } from '../../../../auth/AuthProvider';
import { MODULES } from '../../../../constants/modules';
import { dictionary } from '../../../../i18n';
import { shareExcel } from '../../../../lib/files/share';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useEmployeesKey } from '../employeesShared';
import ContributionsTab from './ContributionsTab';
import DeductionsTab from './DeductionsTab';
import LeaveAllocationsTab from './LeaveAllocationsTab';
import OnboardingImportResult from './OnboardingImportResult';

const t = dictionary.hr.employees.onboarding;
const tips = dictionary.tooltips;

type PickedExcel = PickedFile & { size?: number };

type Props = {
  onDismiss: () => void;
  onNotice: (message: string) => void;
};

// Port of live-repo employees/EmployeeOnboardingDialog.tsx: download the registration
// template, or upload a filled one with optional deductions / contributions / leave
// allocations to apply to the imported employees.
export default function EmployeeOnboardingDialog({ onDismiss, onNotice }: Props) {
  const { palette } = useAppTheme();
  const { organizationHasSubscribed } = useAuth();
  const queryClient = useQueryClient();
  const employeesKey = useEmployeesKey();
  const [tab, setTab] = useState<'download' | 'upload'>('download');
  const [settingTab, setSettingTab] = useState<'deductions' | 'contributions' | 'allocations'>(
    'deductions'
  );
  const [deductionSettings, setDeductionSettings] = useState<OnboardingDeduction[]>([]);
  const [contributionSettings, setContributionSettings] = useState<OnboardingContribution[]>([]);
  const [allocationsSettings, setAllocationsSettings] = useState<OnboardingLeaveAllocation[]>([]);
  const [autoCreateLedger, setAutoCreateLedger] = useState(false);
  const [updateExisting, setUpdateExisting] = useState(false);
  const [file, setFile] = useState<PickedExcel | null>(null);
  const [importResult, setImportResult] = useState<EmployeesImportResult | null>(null);
  const [notice, setNotice] = useState('');

  // ---- Mutations ----
  // Mobile: the template is saved and handed to the share sheet instead of a browser download.
  const downloadMutation = useMutation({
    mutationFn: async () => {
      const buffer = await employeesApi.registrationTemplate();
      await shareExcel(buffer, 'employees-registration-template.xlsx');
    },
    onSuccess: () => setNotice(t.messages.templateDownloaded),
    onError: (error) =>
      setNotice(getErrorMessage(error, dictionary.hr.employees.common.somethingWentWrong)),
  });

  const importMutation = useMutation({
    mutationFn: (excel: PickedFile) =>
      employeesApi.importRegistrationExcel({
        employees_excel: excel,
        create_payable_ledgers: !autoCreateLedger ? 0 : 1,
        update_existing: !updateExisting ? 0 : 1,
        deductions: deductionSettings,
        contributions: contributionSettings,
        leave_allocations: allocationsSettings,
      }),
    onSuccess: (response) => {
      setImportResult(response);
      void queryClient.invalidateQueries({ queryKey: employeesKey });

      const errorsCount = response.errors?.length ?? 0;
      const skipped = response.skipped ?? 0;
      const processed = (response.imported || 0) + (response.updated || 0);

      if (errorsCount > 0) {
        setNotice(
          `${response.message}. ${t.messages.errorsFound.replace('{count}', String(errorsCount))}`
        );
      } else if (processed > 0 && skipped === 0) {
        onNotice(response.message || t.messages.imported);
        onDismiss();
      } else if (processed > 0 && skipped > 0) {
        setNotice(
          `${response.message}. ${t.messages.processedSkipped
            .replace('{processed}', String(processed))
            .replace('{skipped}', String(skipped))}`
        );
      } else {
        setNotice(response.message || t.messages.noneImported);
      }
    },
    onError: (error) =>
      setNotice(getErrorMessage(error, dictionary.hr.employees.common.somethingWentWrong)),
  });

  const busy = downloadMutation.isPending || importMutation.isPending;

  // Mobile: the document picker replaces web's <input type="file" accept=".xlsx,.xls">.
  const pickFile = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
      ],
      copyToCacheDirectory: true,
    });
    if (result.canceled) return;
    const asset = result.assets[0];
    setFile({
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType ?? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      size: asset.size,
    });
    setImportResult(null);
  };

  const handleClose = () => {
    if (!busy) onDismiss();
  };

  const settingsRow = (key: string, first: string, second: string, onDelete: () => void) => (
    <View key={key}>
      <Divider />
      <View style={styles.settingRow}>
        <Text style={[styles.settingCell, { color: palette.textPrimary }]}>{first}</Text>
        <Text style={[styles.settingCell, { color: palette.textPrimary }]}>{second}</Text>
        <IconButton
          icon="delete"
          size={20}
          iconColor={palette.error}
          accessibilityLabel={tips.delete}
          onPress={onDelete}
        />
      </View>
    </View>
  );

  const infoBox = (title: string, body: string) => (
    <View style={[styles.info, { borderColor: palette.info }]}>
      <Text style={[styles.infoTitle, { color: palette.textPrimary }]}>{title}</Text>
      <Text style={{ color: palette.textSecondary }}>{body}</Text>
    </View>
  );

  return (
    <Portal>
      <Modal
        visible
        dismissable={!busy}
        onDismiss={handleClose}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={t.title} />
            <Appbar.Action
              icon="close"
              accessibilityLabel={t.buttons.close}
              disabled={busy}
              onPress={handleClose}
            />
          </Appbar.Header>

          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <SegmentedButtons
              value={tab}
              onValueChange={(value) => {
                setTab(value as 'download' | 'upload');
                if (value === 'upload') setImportResult(null);
              }}
              buttons={[
                { value: 'download', label: t.tabs.download, icon: 'download-outline' },
                { value: 'upload', label: t.tabs.upload, icon: 'upload-outline' },
              ]}
            />

            {busy ? <ProgressBar indeterminate style={styles.progress} /> : null}

            {tab === 'download' ? (
              <View style={styles.stack}>
                {infoBox(t.download.gettingStarted, t.download.instructions)}
                <View style={[styles.dropZone, { borderColor: palette.divider }]}>
                  <Icon source="file-document-outline" size={32} color={palette.primary} />
                  <Text style={[styles.zoneTitle, { color: palette.textPrimary }]}>
                    {t.download.templateTitle}
                  </Text>
                  <Text style={[styles.center, { color: palette.textSecondary }]}>
                    {t.download.templateDescription}
                  </Text>
                </View>
              </View>
            ) : (
              <View style={styles.stack}>
                {infoBox(t.upload.instructionsTitle, t.upload.instructions)}
                <View
                  style={[
                    styles.dropZone,
                    { borderColor: file ? palette.success : palette.divider },
                  ]}
                >
                  <Icon
                    source="file-outline"
                    size={32}
                    color={file ? palette.success : palette.textSecondary}
                  />
                  {file ? (
                    <>
                      <Text style={[styles.zoneTitle, { color: palette.success }]}>
                        {file.name}
                      </Text>
                      <Text style={{ color: palette.textSecondary }}>
                        {((file.size ?? 0) / 1024).toFixed(1)} KB • {t.upload.readyToUpload}
                      </Text>
                      <Button
                        mode="outlined"
                        textColor={palette.error}
                        onPress={() => setFile(null)}
                      >
                        {t.upload.removeFile}
                      </Button>
                    </>
                  ) : (
                    <>
                      <Text style={{ color: palette.textSecondary }}>
                        {t.upload.noFileSelected}
                      </Text>
                      <Button mode="outlined" icon="upload-outline" onPress={() => void pickFile()}>
                        {t.upload.selectFile}
                      </Button>
                    </>
                  )}
                </View>

                {organizationHasSubscribed(MODULES.ACCOUNTS_AND_FINANCE) ? (
                  <View style={styles.switchRow}>
                    <Switch
                      value={autoCreateLedger}
                      accessibilityLabel={t.upload.autoCreateLedger}
                      onValueChange={() => setAutoCreateLedger((prev) => !prev)}
                    />
                    <Text style={[styles.flex, { color: palette.textPrimary }]}>
                      {t.upload.autoCreateLedger}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.switchRow}>
                  <Switch
                    value={updateExisting}
                    accessibilityLabel={t.upload.updateExisting}
                    onValueChange={() => setUpdateExisting((prev) => !prev)}
                  />
                  <Text style={[styles.flex, { color: palette.textPrimary }]}>
                    {t.upload.updateExisting}
                  </Text>
                </View>

                {/* optional data */}
                <SegmentedButtons
                  value={settingTab}
                  onValueChange={(value) => setSettingTab(value as typeof settingTab)}
                  buttons={[
                    { value: 'deductions', label: t.settingTabs.deductions },
                    { value: 'contributions', label: t.settingTabs.contributions },
                    { value: 'allocations', label: t.settingTabs.leaveAllocations },
                  ]}
                />

                {settingTab === 'deductions' ? (
                  <DeductionsTab onAdd={(row) => setDeductionSettings((prev) => [...prev, row])} />
                ) : null}
                {settingTab === 'contributions' ? (
                  <ContributionsTab
                    onAdd={(row) => setContributionSettings((prev) => [...prev, row])}
                  />
                ) : null}
                {settingTab === 'allocations' ? (
                  <LeaveAllocationsTab
                    onAdd={(row) => setAllocationsSettings((prev) => [...prev, row])}
                  />
                ) : null}

                {settingTab === 'deductions'
                  ? deductionSettings.map((item, idx) =>
                      settingsRow(`d-${idx}`, item.deduction_name, item.scope_lable, () =>
                        setDeductionSettings((prev) => prev.filter((_, i) => i !== idx))
                      )
                    )
                  : null}
                {settingTab === 'contributions'
                  ? contributionSettings.map((item, idx) =>
                      settingsRow(`c-${idx}`, item.contribution_name, item.scope_lable, () =>
                        setContributionSettings((prev) => prev.filter((_, i) => i !== idx))
                      )
                    )
                  : null}
                {settingTab === 'allocations'
                  ? allocationsSettings.map((item, idx) =>
                      settingsRow(
                        `a-${idx}`,
                        item.leave_name,
                        parseFloat(String(item.allocation_amount)).toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        }),
                        () => setAllocationsSettings((prev) => prev.filter((_, i) => i !== idx))
                      )
                    )
                  : null}

                {importResult ? <OnboardingImportResult result={importResult} /> : null}
              </View>
            )}
          </ScrollView>

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button mode="outlined" disabled={busy} onPress={handleClose}>
              {t.buttons.close}
            </Button>
            {tab === 'download' ? (
              <Button
                mode="contained"
                icon="download-outline"
                disabled={downloadMutation.isPending}
                onPress={() => downloadMutation.mutate()}
              >
                {downloadMutation.isPending ? t.buttons.downloading : t.buttons.downloadTemplate}
              </Button>
            ) : null}
            {file && tab === 'upload' ? (
              <Button
                mode="contained"
                icon="upload-outline"
                disabled={importMutation.isPending}
                onPress={() => importMutation.mutate(file)}
              >
                {importMutation.isPending ? t.buttons.uploading : t.buttons.uploadImport}
              </Button>
            ) : null}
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
  content: { padding: 16, gap: 12 },
  progress: { marginTop: 4 },
  stack: { gap: 12 },
  info: { borderLeftWidth: 4, borderRadius: 8, padding: 12, gap: 4 },
  infoTitle: { fontFamily: fonts.semiBold },
  dropZone: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  zoneTitle: { fontFamily: fonts.semiBold, fontSize: 16, textAlign: 'center' },
  center: { textAlign: 'center' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  settingRow: { flexDirection: 'row', alignItems: 'center' },
  settingCell: { flex: 5 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
});
