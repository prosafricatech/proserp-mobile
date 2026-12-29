import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import { getErrorMessage } from '../../../api/client';
import { productsApi } from '../../../api/modules/procurement/products/services';
import type { Product } from '../../../api/modules/procurement/products/types';
import { useAuth } from '../../../auth/AuthProvider';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { PERMISSIONS } from '../../../constants/permissions';
import { dictionary, format } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';
import ProductForm from './ProductForm';
import { useScreenNotice } from './ScreenNotice';
import { invalidateProducts, useOrganizationId } from './productsShared';

const t = dictionary.procurement.products.list;
const extra = dictionary.procurementExtra.products.actions;

// Port of live-repo products/productsListItem/ProductItemAction.jsx: Edit (Products:Edit) and
// Delete (Products:Delete).
export default function ProductItemActions({ product }: { product: Product }) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const organizationId = useOrganizationId();
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const setNotice = useScreenNotice();
  const canEdit = checkOrganizationPermission([PERMISSIONS.PRODUCTS_EDIT]);
  const canDelete = checkOrganizationPermission([PERMISSIONS.PRODUCTS_DELETE]);

  // ---- Delete ----
  const deleteMutation = useMutation({
    mutationFn: () => productsApi.remove(product.id),
    onSuccess: (data) => {
      setNotice(data?.message ?? '');
      invalidateProducts(queryClient, organizationId);
    },
    onError: (error) => setNotice(getErrorMessage(error, extra.deleteFailed)),
  });

  if (!canEdit && !canDelete) return null;

  return (
    <View style={styles.actions}>
      {canEdit ? (
        <IconButton
          icon="pencil-outline"
          accessibilityLabel={format(t.mainActions.edit, { name: product.name })}
          onPress={() => setEditOpen(true)}
        />
      ) : null}
      {canDelete ? (
        <IconButton
          icon="delete-outline"
          iconColor={palette.error}
          accessibilityLabel={format(t.mainActions.delete, { name: product.name })}
          disabled={deleteMutation.isPending}
          onPress={() => setConfirmDelete(true)}
        />
      ) : null}

      {editOpen ? (
        <ProductForm
          product={product}
          title={product.type === 'Service' ? extra.editService : extra.editProduct}
          onClose={() => setEditOpen(false)}
          onNotice={setNotice}
        />
      ) : null}
      <ConfirmDialog
        visible={confirmDelete}
        title={t.dialog.showDialog.title}
        message={t.dialog.showDialog.content}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteMutation.mutate();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', justifyContent: 'flex-end' },
});
