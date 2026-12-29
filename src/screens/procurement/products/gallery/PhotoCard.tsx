import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ActivityIndicator, IconButton, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { productsApi } from '../../../../api/modules/procurement/products/services';
import type { ProductPhoto } from '../../../../api/modules/procurement/products/types';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useOrganizationId } from '../productsShared';
import { invalidateProductPhotos } from './photoQueries';

const t = dictionary.procurementExtra.products.gallery;
const tooltips = dictionary.tooltips;

type Props = {
  photo: ProductPhoto;
  productId: number;
  canEdit: boolean;
  index: number;
  total: number;
  reordering: boolean;
  onMove: (index: number, offset: -1 | 1) => void;
  onPreview: () => void;
  onNotice: (message: string) => void;
};

// Port of the PhotoCard in live-repo productsListItem/ProductGallery.jsx. Mobile swaps the
// drag handle for move earlier / move later buttons, which send the same full new order.
export default function PhotoCard({
  photo,
  productId,
  canEdit,
  index,
  total,
  reordering,
  onMove,
  onPreview,
  onNotice,
}: Props) {
  const { palette } = useAppTheme();
  const organizationId = useOrganizationId();
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);

  // ---- Mutations ----
  const setMain = useMutation({
    mutationFn: () => productsApi.setMainPhoto({ productId, photoId: photo.id }),
    onSuccess: () => {
      invalidateProductPhotos(queryClient, organizationId, productId);
      onNotice(t.setMainSuccess);
    },
    onError: (error) => onNotice(getErrorMessage(error, t.setMainFailed)),
  });

  const deletePhoto = useMutation({
    mutationFn: () => productsApi.deletePhoto({ productId, photoId: photo.id }),
    onSuccess: () => {
      setConfirmOpen(false);
      invalidateProductPhotos(queryClient, organizationId, productId);
      onNotice(t.deleteSuccess);
    },
    onError: (error) => {
      setConfirmOpen(false);
      onNotice(getErrorMessage(error, t.deleteFailed));
    },
  });

  const isBusy = setMain.isPending || deletePhoto.isPending;
  const barIconColor = palette.primaryContrast;

  return (
    <View
      style={[
        styles.card,
        photo.is_main
          ? { borderWidth: 2, borderColor: palette.primary }
          : { borderWidth: 1, borderColor: palette.divider },
      ]}
    >
      <Pressable accessibilityRole="imagebutton" accessibilityLabel={t.photo} onPress={onPreview}>
        <Image source={{ uri: photo.full_path }} style={styles.image} contentFit="cover" />
      </Pressable>

      {photo.is_main ? (
        <View style={[styles.mainBadge, { backgroundColor: palette.primary }]}>
          <Text style={[styles.mainText, { color: palette.primaryContrast }]}>{t.main}</Text>
        </View>
      ) : null}

      {isBusy ? (
        <View style={styles.busy}>
          <ActivityIndicator size={24} />
        </View>
      ) : null}

      {canEdit && !isBusy ? (
        <View style={styles.bar}>
          <View style={styles.barGroup}>
            <IconButton
              icon="chevron-left"
              size={18}
              style={styles.barButton}
              iconColor={barIconColor}
              disabled={index === 0 || reordering}
              accessibilityLabel={t.moveEarlier}
              onPress={() => onMove(index, -1)}
            />
            <IconButton
              icon="chevron-right"
              size={18}
              style={styles.barButton}
              iconColor={barIconColor}
              disabled={index === total - 1 || reordering}
              accessibilityLabel={t.moveLater}
              onPress={() => onMove(index, 1)}
            />
          </View>
          {!photo.is_main ? (
            <IconButton
              icon="star-outline"
              size={18}
              style={styles.barButton}
              iconColor={barIconColor}
              accessibilityLabel={tooltips.setAsMainPhoto}
              onPress={() => setMain.mutate()}
            />
          ) : (
            <IconButton
              icon="star"
              size={18}
              style={styles.barButton}
              iconColor={palette.warning}
              disabled
              accessibilityLabel={tooltips.mainPhoto}
            />
          )}
          <IconButton
            icon="delete-outline"
            size={18}
            style={styles.barButton}
            iconColor={palette.error}
            accessibilityLabel={tooltips.deletePhoto}
            onPress={() => setConfirmOpen(true)}
          />
        </View>
      ) : null}

      <ConfirmDialog
        visible={confirmOpen}
        title={t.deleteTitle}
        message={t.deleteContent}
        confirmLabel={t.delete}
        confirming={deletePhoto.isPending}
        onCancel={() => {
          if (!deletePhoto.isPending) setConfirmOpen(false);
        }}
        onConfirm={() => deletePhoto.mutate()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: '48%', borderRadius: 8, overflow: 'hidden' },
  image: { width: '100%', height: 120 },
  mainBadge: {
    position: 'absolute',
    top: 4,
    left: 4,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  mainText: { fontSize: 11, fontWeight: '700' },
  busy: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  barGroup: { flexDirection: 'row' },
  barButton: { margin: 0 },
});
