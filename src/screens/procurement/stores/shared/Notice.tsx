import React from 'react';
import { Portal, Snackbar } from 'react-native-paper';
import { useAppTheme } from '../../../../theme/ThemeProvider';

// Web enqueueSnackbar for the store screens. Rendered in a Portal so a notice raised from a
// list row or a closed dialog still shows at the bottom of the screen.
export default function Notice({
  message,
  isError,
  onDismiss,
}: {
  message: string;
  isError?: boolean;
  onDismiss: () => void;
}) {
  const { palette } = useAppTheme();
  return (
    <Portal>
      <Snackbar
        visible={!!message}
        onDismiss={onDismiss}
        duration={3000}
        style={isError ? { backgroundColor: palette.error } : undefined}
      >
        {message}
      </Snackbar>
    </Portal>
  );
}

export type NoticeState = { message: string; isError?: boolean };
