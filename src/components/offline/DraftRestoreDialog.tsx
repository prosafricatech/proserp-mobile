import dayjs from 'dayjs';
import React from 'react';
import { Button, Dialog, Portal, Text } from 'react-native-paper';
import { dictionary, format } from '../../i18n';
import type { FormDraft } from '../../lib/offline/formDraft';

const t = dictionary.offline.draft;

type Props = {
  /** The draft useFormDraft found; the dialog shows while it is set. */
  draft: FormDraft<unknown> | null;
  onRestore: () => void;
  onDiscard: () => void;
};

// Asks whether to continue from a draft saved on this device (useFormDraft; mobile only). It
// cannot be dismissed by tapping outside, so a draft is never lost by accident.
export default function DraftRestoreDialog({ draft, onRestore, onDiscard }: Props) {
  return (
    <Portal>
      <Dialog visible={!!draft} dismissable={false}>
        <Dialog.Title>{t.title}</Dialog.Title>
        <Dialog.Content>
          <Text>
            {draft
              ? format(t.body, { time: dayjs(draft.savedAt).format('DD MMM YYYY HH:mm') })
              : ''}
          </Text>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDiscard}>{t.discard}</Button>
          <Button mode="contained" onPress={onRestore}>
            {t.restore}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
