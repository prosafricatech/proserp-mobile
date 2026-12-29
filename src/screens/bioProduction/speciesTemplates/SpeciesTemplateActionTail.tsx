// Port of live-repo bioProduction/BioActionTail.tsx as the species templates list uses it
// (BioMasterList's "new" button, shown only with canCreate): opens SpeciesTemplateForm for a new
// template.

import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import { useBioAccess } from '../shared/useBioAccess';
import SpeciesTemplateForm from './SpeciesTemplateForm';

const text = dictionary.bioProduction.speciesTemplates;

type Props = { onNotice: (message: string) => void };

export default function SpeciesTemplateActionTail({ onNotice }: Props) {
  const access = useBioAccess().master('speciesTemplates');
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
        <SpeciesTemplateForm onClose={() => setFormOpen(false)} onSaved={onNotice} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: { margin: 0, width: 44, height: 44 },
});
