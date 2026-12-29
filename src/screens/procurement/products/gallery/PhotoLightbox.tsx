import { Image } from 'expo-image';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { IconButton, Modal, Portal, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ProductPhoto } from '../../../../api/modules/procurement/products/types';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';

const t = dictionary.procurementExtra.products.gallery;
const LIGHT = '#FFFFFF';
const LIGHT_FADED = 'rgba(255,255,255,0.7)';
const BUTTON_BACKGROUND = 'rgba(255,255,255,0.1)';

type Props = {
  photos: ProductPhoto[];
  index: number;
  onClose: () => void;
};

// Port of the Lightbox in live-repo productsListItem/ProductGallery.jsx: one photo at a time
// on a dark backdrop, with a counter, the Main badge and previous / next when there are more.
export default function PhotoLightbox({ photos, index, onClose }: Props) {
  const { palette } = useAppTheme();
  const [current, setCurrent] = useState(index);
  const photo = photos[current] ?? photos[0];

  if (!photo) return null;

  const previous = () => setCurrent((i) => (i - 1 + photos.length) % photos.length);
  const next = () => setCurrent((i) => (i + 1) % photos.length);

  return (
    <Portal>
      <Modal visible onDismiss={onClose} contentContainerStyle={styles.modal}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.close}
          onPress={onClose}
          style={styles.backdrop}
        >
          <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
            <View style={styles.header}>
              <View style={styles.counter}>
                <Text style={{ color: LIGHT_FADED }}>
                  {format(t.counter, { current: current + 1, total: photos.length })}
                </Text>
                {photo.is_main ? (
                  <View style={[styles.mainBadge, { backgroundColor: palette.primary }]}>
                    <Text style={[styles.mainText, { color: palette.primaryContrast }]}>
                      {t.main}
                    </Text>
                  </View>
                ) : null}
              </View>
              <IconButton
                icon="close"
                iconColor={LIGHT}
                containerColor={BUTTON_BACKGROUND}
                accessibilityLabel={t.close}
                onPress={onClose}
                style={styles.close}
              />
            </View>

            <View style={styles.stage}>
              {photos.length > 1 ? (
                <IconButton
                  icon="chevron-left"
                  size={36}
                  iconColor={LIGHT}
                  containerColor={BUTTON_BACKGROUND}
                  accessibilityLabel={t.previous}
                  onPress={previous}
                  style={[styles.navButton, styles.navLeft]}
                />
              ) : null}

              {/* Taps on the photo itself must not close the lightbox (web stopPropagation). */}
              <View style={styles.imageWrap} onStartShouldSetResponder={() => true}>
                <Image
                  source={{ uri: photo.full_path }}
                  style={styles.image}
                  contentFit="contain"
                  accessibilityLabel={t.photo}
                />
              </View>

              {photos.length > 1 ? (
                <IconButton
                  icon="chevron-right"
                  size={36}
                  iconColor={LIGHT}
                  containerColor={BUTTON_BACKGROUND}
                  accessibilityLabel={t.next}
                  onPress={next}
                  style={[styles.navButton, styles.navRight]}
                />
              ) : null}
            </View>
          </SafeAreaView>
        </Pressable>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, margin: 0 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.88)' },
  flex: { flex: 1 },
  header: { minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  counter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mainBadge: { borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  mainText: { fontSize: 11, fontWeight: '700' },
  close: { position: 'absolute', top: 4, right: 8 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  imageWrap: { width: '90%', height: '85%' },
  image: { width: '100%', height: '100%', borderRadius: 8 },
  navButton: { position: 'absolute', zIndex: 1 },
  navLeft: { left: 4 },
  navRight: { right: 4 },
});
