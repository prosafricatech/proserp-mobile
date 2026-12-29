import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Portal, Snackbar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { productsApi } from '../../../../api/modules/procurement/products/services';
import type { Product } from '../../../../api/modules/procurement/products/types';
import { useAuth } from '../../../../auth/AuthProvider';
import { PERMISSIONS } from '../../../../constants/permissions';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { productKeys, useOrganizationId } from '../productsShared';
import PhotoCard from './PhotoCard';
import PhotoLightbox from './PhotoLightbox';
import PhotoUploadDialog from './PhotoUploadDialog';

const t = dictionary.procurementExtra.products.gallery;

// Port of live-repo products/productsListItem/ProductGallery.jsx (Pictures tab): list the
// product photos, preview them, and — with create or edit permission — upload, reorder,
// set the main photo and delete.
export default function ProductGallery({ product }: { product: Product }) {
  const { palette } = useAppTheme();
  const { checkOrganizationPermission } = useAuth();
  const organizationId = useOrganizationId();
  const queryClient = useQueryClient();
  const canEdit = checkOrganizationPermission([
    PERMISSIONS.PRODUCTS_CREATE,
    PERMISSIONS.PRODUCTS_EDIT,
  ]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [orderedIds, setOrderedIds] = useState<number[] | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [notice, setNotice] = useState('');

  // ---- Queries ----
  const photosQuery = useQuery({
    queryKey: productKeys.photos(organizationId, product.id),
    queryFn: () => productsApi.photos(product.id),
    enabled: !!product.id,
  });
  const photos = photosQuery.data ?? [];

  // ---- Mutations ----
  const reorder = useMutation({
    mutationFn: (order: number[]) => productsApi.reorderPhotos({ productId: product.id, order }),
    onSuccess: async () => {
      void queryClient.invalidateQueries({ queryKey: productKeys.list(organizationId) });
      // Keep the new order on screen until the refreshed photos arrive.
      await queryClient.invalidateQueries({
        queryKey: productKeys.photos(organizationId, product.id),
      });
      setOrderedIds(null);
      setNotice(t.reorderSuccess);
    },
    onError: (error) => {
      setOrderedIds(null);
      setNotice(getErrorMessage(error, t.reorderFailed));
    },
  });

  const sortedPhotos = orderedIds
    ? [...photos].sort((a, b) => orderedIds.indexOf(a.id) - orderedIds.indexOf(b.id))
    : photos;

  // Mobile stand-in for web's drag end: swap with the neighbour and save the full order.
  const move = (index: number, offset: -1 | 1) => {
    const target = index + offset;
    if (target < 0 || target >= sortedPhotos.length) return;
    const order = sortedPhotos.map((photo) => photo.id);
    [order[index], order[target]] = [order[target], order[index]];
    setOrderedIds(order);
    reorder.mutate(order);
  };

  if (photosQuery.isLoading) {
    return (
      <View style={styles.grid}>
        {[1, 2].map((key) => (
          <View key={key} style={[styles.skeleton, { backgroundColor: palette.divider }]} />
        ))}
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text variant="titleSmall" style={{ color: palette.textSecondary }}>
          {format(photos.length !== 1 ? t.photosCount : t.photoCount, { count: photos.length })}
        </Text>
        {canEdit ? (
          <Button mode="outlined" compact icon="image-plus" onPress={() => setUploadOpen(true)}>
            {t.addPhotos}
          </Button>
        ) : null}
      </View>

      {photos.length === 0 ? (
        <View style={[styles.alert, { borderColor: palette.info }]}>
          <Text style={{ color: palette.textPrimary }}>
            {t.noPhotos}
            {canEdit ? t.noPhotosHint : ''}
          </Text>
        </View>
      ) : (
        <View style={styles.grid}>
          {sortedPhotos.map((photo, index) => (
            <PhotoCard
              key={photo.id}
              photo={photo}
              productId={product.id}
              canEdit={canEdit}
              index={index}
              total={sortedPhotos.length}
              reordering={reorder.isPending}
              onMove={move}
              onPreview={() => setLightboxIndex(index)}
              onNotice={setNotice}
            />
          ))}
        </View>
      )}

      {lightboxIndex !== null ? (
        <PhotoLightbox
          photos={sortedPhotos}
          index={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      ) : null}

      {canEdit && uploadOpen ? (
        <PhotoUploadDialog
          productId={product.id}
          onClose={() => setUploadOpen(false)}
          onNotice={setNotice}
        />
      ) : null}

      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingVertical: 8, gap: 12 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  alert: { borderWidth: 1, borderRadius: 8, padding: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  skeleton: { width: '48%', height: 120, borderRadius: 8 },
});
