// Port of live-repo humanResources/bankFile/BankFileFormatSettingsDialog.tsx.
import { useMutation } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, Portal, Text, TextInput } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { bankFileApi } from '../../../api/modules/humanResources/bankFile/services';
import type { BankFileFormatDetail } from '../../../api/modules/humanResources/bankFile/types';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';

const t = dictionary.hr.bankFile.settings;

type Props = {
  open: boolean;
  format: BankFileFormatDetail;
  onClose: () => void;
  // Called after settings are saved — the caller downloads the file with them.
  onSaved: () => void;
  // Mobile: web's enqueueSnackbar; the owner renders the message.
  onNotice: (message: string) => void;
};

const initialValues = (format: BankFileFormatDetail) => {
  const initial: Record<string, string> = {};
  format.fields.forEach((field) => {
    initial[field.key] = format.settings?.[field.key] ?? field.default ?? '';
  });
  return initial;
};

/**
 * One-time (per format) setup for the org-specific values a bank's batch file needs. Fields are
 * driven entirely by the format's own settingsFields(), so this works for any registered format.
 */
export default function BankFileFormatSettingsDialog({
  open,
  format,
  onClose,
  onSaved,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  // Web resets the values in an effect when the dialog opens; the owner mounts this component
  // per format, so the initial state does the same.
  const [values, setValues] = useState<Record<string, string>>(() => initialValues(format));

  // ---- Save settings ----
  const { mutate: save, isPending } = useMutation({
    mutationFn: () => bankFileApi.saveFormatSettings(format.code, values),
    onSuccess: () => {
      onNotice(t.saved);
      onSaved();
    },
    onError: (error) => onNotice(getErrorMessage(error)),
  });

  const missingRequired = format.fields.some(
    (field) => field.required && !values[field.key]?.trim()
  );

  return (
    <Portal>
      <Dialog visible={open} onDismiss={onClose} dismissable={!isPending}>
        <Dialog.Title>{t.title.replace('{name}', format.label)}</Dialog.Title>
        <Dialog.ScrollArea style={styles.scrollArea}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={[styles.info, { borderColor: palette.info }]}>
              <Text variant="bodySmall" style={{ color: palette.textPrimary }}>
                {`${t.info1} ${format.label} ${t.info2}`}
              </Text>
            </View>
            {format.fields.length === 0 ? (
              <Text variant="bodyMedium" style={{ color: palette.textSecondary }}>
                {t.noConfig}
              </Text>
            ) : null}
            {format.fields.map((field) => (
              <TextInput
                key={field.key}
                mode="outlined"
                dense
                label={field.required ? `${field.label} *` : field.label}
                value={values[field.key] ?? ''}
                onChangeText={(text) => setValues((prev) => ({ ...prev, [field.key]: text }))}
              />
            ))}
          </ScrollView>
        </Dialog.ScrollArea>
        <Dialog.Actions>
          <Button onPress={onClose} disabled={isPending}>
            {t.cancel}
          </Button>
          <Button
            mode="contained"
            loading={isPending}
            disabled={missingRequired || isPending}
            onPress={() => save()}
          >
            {t.saveAndDownload}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  scrollArea: { paddingHorizontal: 0, maxHeight: 420 },
  content: { padding: 16, gap: 12 },
  info: { borderWidth: 1, borderRadius: 8, padding: 10 },
});
