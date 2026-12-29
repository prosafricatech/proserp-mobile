// Port of live-repo bioProduction/BioActionTail.tsx as the batches list uses it (BioMasterList's
// "new" button, shown only to those who may create batches): opens BatchForm for the chosen farm.

import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton } from 'react-native-paper';
import type { BioFarm } from '../../../api/modules/bioProduction/types';
import { dictionary } from '../../../i18n';
import { useBioAccess } from '../shared/useBioAccess';
import BatchForm from './BatchForm';

const text = dictionary.bioProduction.batches;

type Props = {
  farm: BioFarm;
  /** The page's notice (web success snackbar). */
  onNotice: (message: string) => void;
};

export default function BatchActionTail({ farm, onNotice }: Props) {
  const access = useBioAccess().batches;
  const [formOpen, setFormOpen] = useState(false);

  if (!access.create) return null;

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        style={styles.button}
        accessibilityLabel={text.new}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? (
        <BatchForm farm={farm} onClose={() => setFormOpen(false)} onNotice={onNotice} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: { margin: 0, width: 44, height: 44 },
});
