import React, { useState } from 'react';
import { IconButton, Portal, Snackbar } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import ProductCategoryForm from './ProductCategoryForm';

// Port of live-repo productCategories/ProductCategoryActionTail.tsx (no permission gate on web).
export default function ProductCategoryActionTail() {
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        accessibilityLabel={dictionary.procurement.productCategories.list.labels.newCreateLabel}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? (
        <ProductCategoryForm onClose={() => setFormOpen(false)} onNotice={setNotice} />
      ) : null}
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </>
  );
}
