import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  Appbar,
  Button,
  HelperText,
  Icon,
  IconButton,
  Modal,
  Portal,
  Snackbar,
  Text,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getErrorMessage } from '../../../../api/client';
import { productsApi } from '../../../../api/modules/procurement/products/services';
import type { PickedFile } from '../../../../api/upload';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { useOrganizationId } from '../productsShared';
import { invalidateProductPhotos } from './photoQueries';

const t = dictionary.procurementExtra.products.gallery;

type Props = {
  productId: number;
  onClose: () => void;
  onNotice: (message: string) => void;
};

// Port of the UploadDialog in live-repo productsListItem/ProductGallery.jsx: pick several
// photos, review them, then upload them together.
export default function PhotoUploadDialog({ productId, onClose, onNotice }: Props) {
  const { palette } = useAppTheme();
  const organizationId = useOrganizationId();
  const queryClient = useQueryClient();
  const [previews, setPreviews] = useState<PickedFile[]>([]);
  const [denied, setDenied] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const upload = useMutation({
    mutationFn: (files: PickedFile[]) => productsApi.uploadPhotos({ productId, files }),
    onSuccess: () => {
      invalidateProductPhotos(queryClient, organizationId, productId);
      onNotice(t.uploadSuccess);
      onClose();
    },
    // Shown inside the dialog: a notice from the gallery would sit under this modal.
    onError: (error) => setErrorMessage(getErrorMessage(error, t.uploadFailed)),
  });

  // Mobile: the photo library replaces web's hidden <input type="file" multiple>.
  const pickPhotos = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setDenied(true);
      return;
    }
    setDenied(false);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.9,
    });
    if (result.canceled) return;
    const picked = result.assets.map((asset, index) => ({
      uri: asset.uri,
      name: asset.fileName ?? `photo-${Date.now()}-${index}.jpg`,
      type: asset.mimeType ?? 'image/jpeg',
    }));
    setPreviews((current) => [...current, ...picked]);
  };

  const close = () => {
    if (!upload.isPending) onClose();
  };

  return (
    <Portal>
      <Modal
        visible
        dismissable={!upload.isPending}
        onDismiss={close}
        contentContainerStyle={[styles.modal, { backgroundColor: palette.background }]}
      >
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <Appbar.Header statusBarHeight={0} style={{ backgroundColor: palette.paper }}>
            <Appbar.Content title={t.addPhotos} />
            <Appbar.Action
              icon="close"
              accessibilityLabel={t.cancel}
              disabled={upload.isPending}
              onPress={close}
            />
          </Appbar.Header>

          <ScrollView contentContainerStyle={styles.content}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.selectPhotos}
              onPress={() => void pickPhotos()}
              style={[styles.dropZone, { borderColor: palette.divider }]}
            >
              <Icon source="image-plus" size={40} color={palette.textSecondary} />
              <Text style={{ color: palette.textSecondary }}>{t.selectPhotos}</Text>
              <Text variant="bodySmall" style={[styles.center, { color: palette.textSecondary }]}>
                {t.photoTypes}
              </Text>
            </Pressable>
            <HelperText type="error" visible={denied}>
              {t.permissionDenied}
            </HelperText>

            <View style={styles.grid}>
              {previews.map((file, index) => (
                <View
                  key={`${file.uri}-${index}`}
                  style={[styles.preview, { borderColor: palette.divider }]}
                >
                  <Image
                    source={{ uri: file.uri }}
                    style={styles.previewImage}
                    contentFit="cover"
                  />
                  <IconButton
                    icon="close"
                    size={16}
                    iconColor={palette.primaryContrast}
                    style={styles.removePreview}
                    accessibilityLabel={t.removePhoto}
                    onPress={() => setPreviews((current) => current.filter((_, i) => i !== index))}
                  />
                  <Text
                    numberOfLines={1}
                    variant="labelSmall"
                    style={[styles.fileName, { color: palette.textSecondary }]}
                  >
                    {file.name}
                  </Text>
                </View>
              ))}
            </View>
          </ScrollView>

          <View style={[styles.footer, { borderColor: palette.divider }]}>
            <Button onPress={close} disabled={upload.isPending}>
              {t.cancel}
            </Button>
            <Button
              mode="contained"
              icon="upload"
              loading={upload.isPending}
              disabled={previews.length === 0 || upload.isPending}
              onPress={() => upload.mutate(previews)}
            >
              {previews.length > 0 ? format(t.uploadCount, { count: previews.length }) : t.upload}
            </Button>
          </View>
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
  content: { padding: 16, gap: 8 },
  dropZone: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  center: { textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  preview: { width: '31%', borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  previewImage: { width: '100%', height: 100 },
  removePreview: {
    position: 'absolute',
    top: 0,
    right: 0,
    margin: 2,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  fileName: { paddingHorizontal: 4, paddingVertical: 2 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
  },
});
