import React, { useState } from 'react';
import { IconButton, Menu, Portal, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import ProductExcelDialog, { type ProductExcelTab } from './excel/ProductExcelDialog';
import ProductForm from './ProductForm';
import ProductsMergeForm from './ProductsMergeForm';

const labels = dictionary.procurement.products.list.labels;
const extra = dictionary.procurementExtra.products;

// Port of live-repo products/ProductActionTail.jsx (the phone SpeedDial): new product, merge
// products, and the Excel template download / upload dialog. Products.tsx shows it only with
// PRODUCTS_CREATE, like web ProductsList.
export default function ProductActionTail() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [newProductFormOpen, setNewProductFormOpen] = useState(false);
  const [productMergeFormOpen, setProductMergeFormOpen] = useState(false);
  const [excelDialogOpen, setExcelDialogOpen] = useState(false);
  const [excelTab, setExcelTab] = useState<ProductExcelTab>('download');
  const [notice, setNotice] = useState('');

  const open = (show: (value: boolean) => void) => {
    setMenuOpen(false);
    show(true);
  };

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="plus"
            mode="outlined"
            accessibilityLabel={extra.actions.productActions}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        <Menu.Item
          leadingIcon="plus"
          title={labels.newCreateLabel}
          onPress={() => open(setNewProductFormOpen)}
        />
        <Menu.Item
          leadingIcon="call-merge"
          title={labels.mergeLabel}
          onPress={() => open(setProductMergeFormOpen)}
        />
        {/* Web's label key (downloadLabel) is missing from its dictionary; use the Excel one. */}
        <Menu.Item
          leadingIcon="file-excel"
          title={labels.excelTamplate}
          onPress={() => open(setExcelDialogOpen)}
        />
      </Menu>

      {newProductFormOpen ? (
        <ProductForm onClose={() => setNewProductFormOpen(false)} onNotice={setNotice} />
      ) : null}
      {productMergeFormOpen ? (
        <ProductsMergeForm onClose={() => setProductMergeFormOpen(false)} onNotice={setNotice} />
      ) : null}
      {excelDialogOpen ? (
        <ProductExcelDialog
          tab={excelTab}
          onTabChange={setExcelTab}
          onClose={() => setExcelDialogOpen(false)}
          onNotice={setNotice}
        />
      ) : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
