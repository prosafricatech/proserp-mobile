import { Image } from 'expo-image';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { fonts } from '../../../theme/palette';
import { useAppTheme } from '../../../theme/ThemeProvider';

type Props = {
  uri?: string | null;
  name?: string;
  size?: number;
  // ProformaOnScreen's avatar sits on primary.light; PhotoThumbnail on MUI's grey.
  tone?: 'grey' | 'brand';
};

// Port of live-repo productAndServices/products/PhotoCard.tsx (PhotoThumbnail) and the product
// <Avatar> of ProformaOnScreen: the product photo, or its first letter.
export default function ProductThumbnail({ uri, name, size = 36, tone = 'grey' }: Props) {
  const { palette, brandLight } = useAppTheme();
  const box = { width: size, height: size, borderRadius: 4 };

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={box}
        contentFit="cover"
        accessibilityIgnoresInvertColors
        accessible={false}
      />
    );
  }

  return (
    <View
      style={[styles.fallback, box, { backgroundColor: tone === 'brand' ? brandLight : '#BDBDBD' }]}
    >
      <Text style={[styles.letter, { color: palette.primaryContrast, fontSize: size * 0.4 }]}>
        {name?.charAt(0)?.toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { alignItems: 'center', justifyContent: 'center' },
  letter: { fontFamily: fonts.bold },
});
