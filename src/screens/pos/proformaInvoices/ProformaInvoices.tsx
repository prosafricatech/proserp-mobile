import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Portal, Snackbar, Text } from 'react-native-paper';
import type { UserOutlet } from '../../../api/modules/pos/counter/types';
import { dictionary } from '../../../i18n';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';
import { OutletProvider, useSalesOutlet } from '../outlet/OutletProvider';
import { OutletSelector } from '../outlet/OutletSelector';
import ProformaActionTail from './ProformaActionTail';
import ProformaInvoicesList from './ProformaInvoicesList';

const t = dictionary.posExtra.proformas.list;

// Port of live-repo pos/proformaInvoices/ProformaInvoices.tsx: the page heading, the outlet
// toolbar (web Toolbar) and the list, inside the OutletProvider every proforma form reads.
export function ProformaInvoices() {
  return (
    <OutletProvider>
      <ProformaInvoicesPage />
    </OutletProvider>
  );
}

function ProformaInvoicesPage() {
  const { palette } = useAppTheme();
  const { activeOutlet, setActiveOutlet } = useSalesOutlet();
  // Success and error messages outlive the row or dialog that raised them.
  const [notice, setNotice] = useState('');

  // Web Toolbar: one outlet becomes the active outlet; anything else clears it.
  const changeOutlet = useCallback(
    (value: UserOutlet | UserOutlet[] | null) =>
      setActiveOutlet(value && !Array.isArray(value) ? value : null),
    [setActiveOutlet]
  );

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <View style={styles.top}>
        <View style={styles.heading}>
          <Text variant="headlineSmall" style={[styles.title, { color: palette.textPrimary }]}>
            {t.title}
          </Text>
          {/* Web ProformaInvoicesList: no "new proforma" button for All Outlets. */}
          {activeOutlet && String(activeOutlet.id) !== 'all' ? (
            <ProformaActionTail onNotice={setNotice} />
          ) : null}
        </View>
        <OutletSelector onChange={changeOutlet} />
      </View>

      <ProformaInvoicesList onNotice={setNotice} />

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={3500}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { paddingHorizontal: 16, paddingTop: 12 },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  title: { fontFamily: fonts.bold, flexShrink: 1 },
});
