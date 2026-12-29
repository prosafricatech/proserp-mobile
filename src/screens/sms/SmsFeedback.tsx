// Mobile stand-in for the notistack snackbars of live-repo SmsSendForm and SmsBulkSendForm
// (variants success, warning and error). It renders in a Portal, above the tab panels.

import React from 'react';
import { Portal, Snackbar } from 'react-native-paper';
import { useAppTheme } from '../../theme/ThemeProvider';

export type SmsFeedbackMessage = {
  text: string;
  variant: 'success' | 'warning' | 'error';
};

type Props = {
  feedback: SmsFeedbackMessage | null;
  onDismiss: () => void;
};

export default function SmsFeedback({ feedback, onDismiss }: Props) {
  const { palette } = useAppTheme();
  // The app's success snackbars keep Paper's default colours; warnings and errors take the
  // palette's colour, as web's variants do.
  const backgroundColor =
    feedback?.variant === 'error'
      ? palette.error
      : feedback?.variant === 'warning'
        ? palette.warning
        : undefined;

  return (
    <Portal>
      <Snackbar
        visible={!!feedback}
        onDismiss={onDismiss}
        duration={4000}
        style={backgroundColor ? { backgroundColor } : undefined}
      >
        {feedback?.text ?? ''}
      </Snackbar>
    </Portal>
  );
}
