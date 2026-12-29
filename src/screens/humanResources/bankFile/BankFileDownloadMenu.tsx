// Port of live-repo humanResources/bankFile/BankFileDownloadMenu.tsx.
import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Dialog,
  IconButton,
  Portal,
  Searchbar,
  Snackbar,
  Text,
  TouchableRipple,
} from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { bankFileApi } from '../../../api/modules/humanResources/bankFile/services';
import type {
  BankFileFormatDetail,
  BankFileFormatOption,
} from '../../../api/modules/humanResources/bankFile/types';
import { useAuth } from '../../../auth/AuthProvider';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import BankFileFormatSettingsDialog from './BankFileFormatSettingsDialog';

const t = dictionary.hr.bankFile;

export type BankFileDownloadMenuProps = {
  /** Fetches + saves the file for the chosen format code — endpoint differs per caller (a payroll
   * run's salary sheet vs. a period's advances), so this component only drives the format picker,
   * not the actual download. */
  onDownload: (formatCode: string) => Promise<void>;
  disabled?: boolean;
};

/**
 * Format picker for "Download Bank File" — lists every registered bank format plus a per-format
 * settings (gear) icon for the org-specific values that format needs. Shared between the salary
 * bank-transfer list and the advances transfer sheet.
 * Mobile: web's anchored Popover becomes a dialog with the same search box and list.
 */
export default function BankFileDownloadMenu({ onDownload, disabled }: BankFileDownloadMenuProps) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [downloadingCode, setDownloadingCode] = useState<string | null>(null);
  const [settingsFormat, setSettingsFormat] = useState<BankFileFormatDetail | null>(null);
  const [notice, setNotice] = useState('');

  // ---- Registered bank formats ----
  const { data: formats = [] } = useQuery<BankFileFormatOption[]>({
    queryKey: ['humanResources', authOrganization?.organization.id, 'bankFileFormats'],
    queryFn: bankFileApi.formats,
  });

  const filteredFormats = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return formats;
    return formats.filter((format) => format.label.toLowerCase().includes(term));
  }, [formats, search]);

  const closeMenu = () => {
    setMenuOpen(false);
    setSearch('');
  };

  const handleDownload = async (code: string) => {
    closeMenu();
    setDownloadingCode(code);
    try {
      await onDownload(code);
    } catch (error) {
      setNotice(getErrorMessage(error));
    } finally {
      setDownloadingCode(null);
    }
  };

  const handleConfigure = async (code: string) => {
    closeMenu();
    try {
      setSettingsFormat(await bankFileApi.formatSettings(code));
    } catch (error) {
      setNotice(getErrorMessage(error));
    }
  };

  return (
    <>
      {downloadingCode ? (
        <View style={styles.spinner}>
          <ActivityIndicator size={20} />
        </View>
      ) : (
        <IconButton
          icon="bank-outline"
          iconColor={palette.primary}
          disabled={disabled}
          accessibilityLabel={dictionary.tooltips.downloadBankFile}
          onPress={() => setMenuOpen(true)}
        />
      )}

      <Portal>
        <Dialog visible={menuOpen} onDismiss={closeMenu}>
          <Dialog.Title>{dictionary.tooltips.downloadBankFile}</Dialog.Title>
          <View style={styles.searchWrap}>
            <Searchbar
              autoFocus
              placeholder={t.menu.searchPlaceholder}
              value={search}
              onChangeText={setSearch}
              style={styles.search}
              inputStyle={styles.searchInput}
            />
          </View>
          <Dialog.ScrollArea style={styles.scrollArea}>
            <ScrollView keyboardShouldPersistTaps="handled">
              {filteredFormats.length === 0 ? (
                <Text style={[styles.empty, { color: palette.textSecondary }]}>
                  {t.menu.noMatch}
                </Text>
              ) : null}
              {filteredFormats.map((format) => (
                <TouchableRipple
                  key={format.code}
                  accessibilityRole="button"
                  onPress={() => void handleDownload(format.code)}
                >
                  <View style={styles.item}>
                    <Text style={[styles.itemLabel, { color: palette.textPrimary }]}>
                      {format.label}
                    </Text>
                    <IconButton
                      icon="cog-outline"
                      size={18}
                      accessibilityLabel={t.menu.configure.replace('{name}', format.label)}
                      onPress={() => void handleConfigure(format.code)}
                    />
                  </View>
                </TouchableRipple>
              ))}
            </ScrollView>
          </Dialog.ScrollArea>
        </Dialog>
      </Portal>

      {settingsFormat ? (
        <BankFileFormatSettingsDialog
          open={!!settingsFormat}
          format={settingsFormat}
          onClose={() => setSettingsFormat(null)}
          onNotice={setNotice}
          onSaved={() => {
            const code = settingsFormat.code;
            setSettingsFormat(null);
            void handleDownload(code);
          }}
        />
      ) : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3000}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  spinner: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  searchWrap: { paddingHorizontal: 16, paddingBottom: 8 },
  search: { height: 44 },
  searchInput: { minHeight: 44 },
  scrollArea: { paddingHorizontal: 0, maxHeight: 400 },
  empty: { paddingHorizontal: 16, paddingVertical: 8 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 16,
    minHeight: 48,
  },
  itemLabel: { flex: 1 },
});
