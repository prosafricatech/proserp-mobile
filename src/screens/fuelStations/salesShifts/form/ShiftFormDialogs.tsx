// The shift form's dialogs: web's "Confirm Hold Action", and the mobile ones: a payment typed but
// not added (the Add and Submit rule), the server's "already exists" answer with a way to open
// that shift, and what changed on the server since a device draft was filled.

import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Button, Dialog, Portal, Text } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';

const t = dictionary.fuelStations.shifts;

/** Web's hold dialog: Cancel, or Confirm Hold (warning colour). */
export function HoldDialog({
  visible,
  saving,
  disabled,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  saving: boolean;
  disabled: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { palette } = useAppTheme();
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onCancel}>
        <Dialog.Title>{t.dialogs.confirmHoldAction}</Dialog.Title>
        <Dialog.Content>
          <Text>{t.dialogs.confirmHoldText}</Text>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onCancel} textColor={palette.textSecondary}>
            {t.buttons.cancel}
          </Button>
          <Button
            mode="contained"
            buttonColor={palette.warning}
            loading={saving}
            disabled={disabled || saving}
            onPress={onConfirm}
          >
            {t.buttons.confirmHold}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

/**
 * Deviation (user decision, 2026-12-23): a payment received was typed but not added when Hold
 * or Close Shift was pressed. "Add and Submit" adds it, then saves.
 */
export function UnsavedPaymentDialog({
  visible,
  onAddAndSubmit,
  onSubmitWithoutAdd,
  onCancel,
}: {
  visible: boolean;
  onAddAndSubmit: () => void;
  onSubmitWithoutAdd: () => void;
  onCancel: () => void;
}) {
  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onCancel}>
        <Dialog.Title>{t.mobile.unsavedTitle}</Dialog.Title>
        <Dialog.Content>
          <Text>{t.mobile.unsavedPayment}</Text>
        </Dialog.Content>
        <Dialog.Actions style={styles.stacked}>
          <Button mode="contained" onPress={onAddAndSubmit}>
            {t.mobile.addAndSubmit}
          </Button>
          <Button onPress={onSubmitWithoutAdd}>{t.mobile.submitWithoutAdd}</Button>
          <Button onPress={onCancel}>{t.buttons.cancel}</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

/**
 * The server refused a new shift because one already exists for the team and period. Web keeps
 * its message on screen; mobile also stops the autosave and offers to open that shift.
 */
export function AlreadyExistsDialog({
  message,
  opening,
  onOpen,
  onClose,
}: {
  /** The server's message; the dialog shows while it is set. */
  message: string | null;
  opening: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  const { palette } = useAppTheme();
  return (
    <Portal>
      <Dialog visible={!!message} dismissable={false}>
        <Dialog.Title>{t.mobile.alreadyExistsTitle}</Dialog.Title>
        <Dialog.Content>
          <Text style={{ color: palette.error }}>{message}</Text>
        </Dialog.Content>
        <Dialog.Actions style={styles.stacked}>
          <Button mode="contained" loading={opening} disabled={opening} onPress={onOpen}>
            {t.mobile.openExistingShift}
          </Button>
          <Button disabled={opening} onPress={onClose}>
            {t.mobile.close}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

/** What changed on the server since a device draft was filled (now in the form). */
export function RecheckDialog({ lines, onClose }: { lines: string[] | null; onClose: () => void }) {
  return (
    <Portal>
      <Dialog visible={!!lines} onDismiss={onClose}>
        <Dialog.Title>{t.mobile.recheckTitle}</Dialog.Title>
        <Dialog.ScrollArea style={styles.scrollArea}>
          <ScrollView contentContainerStyle={styles.lines}>
            <Text>{t.mobile.recheckIntro}</Text>
            {(lines ?? []).map((line) => (
              <Text key={line}>{`• ${line}`}</Text>
            ))}
          </ScrollView>
        </Dialog.ScrollArea>
        <Dialog.Actions>
          <Button onPress={onClose}>{t.mobile.ok}</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  stacked: { flexDirection: 'column', alignItems: 'stretch', gap: 4 },
  scrollArea: { maxHeight: 360, paddingHorizontal: 0 },
  lines: { paddingHorizontal: 24, paddingVertical: 12, gap: 8 },
});
