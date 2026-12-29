import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { IconButton, Menu } from 'react-native-paper';
import { productCategoriesApi } from '../../../api/modules/procurement/productCategories/services';
import type { ProductCategory } from '../../../api/modules/procurement/productCategories/types';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { dictionary } from '../../../i18n';
import { useOrganizationId } from '../products/productsShared';
import { useScreenNotice } from '../products/ScreenNotice';
import ProductCategoryForm from './ProductCategoryForm';
import { productCategoryKeys } from './productCategoriesShared';

const t = dictionary.procurement.productCategories;

// Port of live-repo productCategories/ProductCategoryItemAction.tsx (no permission gates on
// web: every user who can open the page sees Edit and Delete).
export default function ProductCategoryItemActions({
  productCategory,
}: {
  productCategory: ProductCategory;
}) {
  const organizationId = useOrganizationId();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const setNotice = useScreenNotice();

  // ---- Delete ----
  const deleteMutation = useMutation({
    mutationFn: () => productCategoriesApi.remove(productCategory.id),
    onSuccess: () => {
      setNotice(t.form.messages.deleteSuccess);
      void queryClient.invalidateQueries({ queryKey: productCategoryKeys.all(organizationId) });
    },
    // Web always shows its own message here, not the backend's.
    onError: () => setNotice(t.form.errors.messages.deleteResponse),
  });

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="dots-horizontal"
            accessibilityLabel={t.list.labels.actions}
            onPress={() => setMenuOpen(true)}
          />
        }
      >
        <Menu.Item
          leadingIcon="pencil-outline"
          title={t.list.actionsTitle.labels.edit}
          onPress={() => {
            setMenuOpen(false);
            setEditOpen(true);
          }}
        />
        <Menu.Item
          leadingIcon="delete-outline"
          title={t.list.actionsTitle.labels.delete}
          onPress={() => {
            setMenuOpen(false);
            setConfirmDelete(true);
          }}
        />
      </Menu>

      {editOpen ? (
        <ProductCategoryForm
          productCategory={productCategory}
          onClose={() => setEditOpen(false)}
          onNotice={setNotice}
        />
      ) : null}

      <ConfirmDialog
        visible={confirmDelete}
        title={t.list.dialog.showDialog.title}
        message={t.list.dialog.showDialog.content}
        confirmLabel={t.list.actionsTitle.labels.delete}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteMutation.mutate();
        }}
      />
    </>
  );
}
