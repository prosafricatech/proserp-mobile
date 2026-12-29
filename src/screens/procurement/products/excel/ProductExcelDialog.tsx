import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Appbar, Modal, Portal, SegmentedButtons, Snackbar } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import ExcelTemplateDownloadTab from './ExcelTemplateDownloadTab';
import ProductsExcelImport from './ProductsExcelImport';

const excelForm = dictionary.procurement.products.excelForm;

export type ProductExcelTab = 'download' | 'upload';

type Props = {
  tab: ProductExcelTab; // kept by the action tail: web reopens on the last tab used
  onTabChange: (tab: ProductExcelTab) => void;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of the Excel dialog in live-repo products/ProductActionTail.jsx: Download (registration
// template) and Upload (filled template) tabs.
export default function ProductExcelDialog({ tab, onTabChange, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const [errorMessage, setErrorMessage] = useState('');

  return (
    <Portal>
      <Modal
        visible
        onDismiss={onClose}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content
              title={tab === 'download' ? excelForm.title : excelForm.labels.uploadTitle}
            />
            <Appbar.Action
              icon="close"
              accessibilityLabel={excelForm.buttons.cancel}
              onPress={onClose}
            />
          </Appbar.Header>

          <View style={styles.tabs}>
            <SegmentedButtons
              value={tab}
              onValueChange={(value) => onTabChange(value as ProductExcelTab)}
              buttons={[
                { value: 'download', label: excelForm.labels.download, icon: 'download' },
                { value: 'upload', label: excelForm.labels.upload, icon: 'upload' },
              ]}
            />
          </View>

          {tab === 'download' ? (
            <ExcelTemplateDownloadTab onClose={onClose} onError={setErrorMessage} />
          ) : (
            <ProductsExcelImport onClose={onClose} onNotice={onNotice} onError={setErrorMessage} />
          )}
        </SafeAreaView>
        <Snackbar visible={!!errorMessage} onDismiss={() => setErrorMessage('')} duration={4000}>
          {errorMessage}
        </Snackbar>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  flex: { flex: 1 },
  tabs: { paddingHorizontal: 16, paddingTop: 12 },
});
