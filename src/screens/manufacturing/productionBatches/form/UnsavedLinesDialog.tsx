// Port of the "Unsaved Changes" dialog of live-repo ProductionBatchesForm / ProductionBatchesForm2:
// a line was typed but not added when Initiate or Close was pressed. "Add and Submit" adds it
// (mobile: every line typed, then saves once); "Submit without add" saves what is listed.

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Dialog, IconButton, Portal, Text } from 'react-native-paper';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';

const t = dictionary.manufacturing.batches;

type Props = {
  visible: boolean;
  onAddAndSubmit: () => void;
  onSubmitWithoutAdd: () => void;
  onDismiss: () => void;
};

export default function UnsavedLinesDialog({
  visible,
  onAddAndSubmit,
  onSubmitWithoutAdd,
  onDismiss,
}: Props) {
  const { palette } = useAppTheme();

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss}>
        <View style={styles.titleRow}>
          <Dialog.Title style={styles.title}>{t.dialogs.unsavedChanges}</Dialog.Title>
          <IconButton
            icon="close-circle-outline"
            iconColor={palette.primary}
            accessibilityLabel={dictionary.tooltips.close}
            style={styles.close}
            onPress={onDismiss}
          />
        </View>
        <Dialog.Content>
          <Text>{t.dialogs.lastItemNotAdded}</Text>
        </Dialog.Content>
        <Dialog.Actions style={styles.actions}>
          <Button contentStyle={styles.button} onPress={onAddAndSubmit}>
            {t.buttons.addAndSubmit}
          </Button>
          <Button
            contentStyle={styles.button}
            textColor={palette.secondary}
            onPress={onSubmitWithoutAdd}
          >
            {t.buttons.submitWithoutAdd}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { flex: 1 },
  close: { marginRight: 12, width: 44, height: 44 },
  actions: { flexWrap: 'wrap' },
  button: { minHeight: 44 },
});
