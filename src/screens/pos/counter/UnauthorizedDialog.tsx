import React from 'react';
import { Button, Dialog, Portal, Text } from 'react-native-paper';
import { dictionary } from '../../../i18n';

const t = dictionary.posExtra.counter.access;

// Web renders <UnauthorizedAccess /> inside a dialog whose permission check fails; mobile
// shows the same message in a small dialog.
export default function UnauthorizedDialog({ onDismiss }: { onDismiss: () => void }) {
  return (
    <Portal>
      <Dialog visible onDismiss={onDismiss}>
        <Dialog.Content>
          <Text>{t.unauthorized}</Text>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss}>{t.close}</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
