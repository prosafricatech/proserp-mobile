// Port of live-repo shared/Information/InfoHint.tsx (re-exported by bioProduction/InfoHint.tsx):
// an info icon that shows a longer explanation, so forms stay short. Web shows a tooltip on
// click or hover; mobile opens a small dialog on tap.

import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Dialog, IconButton, Portal, Text } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import { useAppTheme } from '../../../theme/ThemeProvider';

export default function InfoHint({ text }: { text: string }) {
  const { palette } = useAppTheme();
  const [open, setOpen] = useState(false);

  return (
    <>
      <IconButton
        icon="information-outline"
        iconColor={palette.info}
        size={20}
        style={styles.button}
        onPress={() => setOpen(true)}
        accessibilityLabel={text}
      />
      <Portal>
        <Dialog visible={open} onDismiss={() => setOpen(false)}>
          <Dialog.Content>
            <Text variant="bodyMedium" style={{ color: palette.textPrimary }}>
              {text}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setOpen(false)}>{dictionary.tooltips.close}</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

const styles = StyleSheet.create({
  // 44pt touch target around a small icon.
  button: { margin: 0, width: 44, height: 44 },
});
