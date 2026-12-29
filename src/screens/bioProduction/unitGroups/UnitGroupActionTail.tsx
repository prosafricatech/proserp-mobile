// Port of live-repo bioProduction/BioActionTail.tsx as the unit groups list uses it
// (BioMasterList's "new" button, shown only with canCreate): opens UnitGroupForm for a new group.

import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import { useBioAccess } from '../shared/useBioAccess';
import UnitGroupForm from './UnitGroupForm';

const text = dictionary.bioProduction.unitGroups;

type Props = { onNotice: (message: string) => void };

export default function UnitGroupActionTail({ onNotice }: Props) {
  const access = useBioAccess().master('unitGroups');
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
      {formOpen ? <UnitGroupForm onClose={() => setFormOpen(false)} onSaved={onNotice} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: { margin: 0, width: 44, height: 44 },
});
