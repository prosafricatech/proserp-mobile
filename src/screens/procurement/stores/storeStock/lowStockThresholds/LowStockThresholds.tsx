import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Appbar, Button, IconButton, Modal, Portal } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { useStoreProfile } from '../../profile/StoreProfileProvider';
import Notice, { type NoticeState } from '../../shared/Notice';
import LowStockThresholdForm from './LowStockThresholdForm';
import LowStockThresholdsList from './LowStockThresholdsList';

// Port of live-repo lowStockThresholds/LowStockThresholds.jsx and
// LowStockThresholdDialogContent.jsx: the alert button and its full-screen dialog (add form on
// top, the store's thresholds below, Close at the bottom).
export default function LowStockThresholds() {
  const { palette } = useAppTheme();
  // Read here, in the screen tree: the dialog below renders in a Paper Portal, which sits
  // outside StoreProfileProvider, so its contents get the store through props.
  const { activeStore, mainStore } = useStoreProfile();
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<NoticeState>({ message: '' });

  return (
    <>
      <IconButton
        icon="bell-plus-outline"
        iconColor={palette.warning}
        accessibilityLabel={dictionary.tooltips.setLowStockThresholds}
        onPress={() => setOpen(true)}
      />
      {open ? (
        <Portal>
          <Modal
            visible
            onDismiss={() => setOpen(false)}
            contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
          >
            <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
              <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
                <Appbar.Content title={dictionary.procurementExtra.stores.lowStock.title} />
              </Appbar.Header>
              <LowStockThresholdForm activeStore={activeStore ?? null} onNotice={setNotice} />
              <View style={styles.flex}>
                <LowStockThresholdsList
                  storeId={(activeStore?.id ?? mainStore?.id) as number}
                  onNotice={setNotice}
                />
              </View>
              <View style={[styles.footer, { borderColor: palette.divider }]}>
                <Button mode="outlined" onPress={() => setOpen(false)}>
                  {dictionary.procurement.forms.stores.lowStockThreshold.buttons.close}
                </Button>
              </View>
            </SafeAreaView>
          </Modal>
          {/* Inside the dialog's Portal so the notice shows above the dialog. */}
          <Notice
            message={notice.message}
            isError={notice.isError}
            onDismiss={() => setNotice({ message: '' })}
          />
        </Portal>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', padding: 12, borderTopWidth: 1 },
});
