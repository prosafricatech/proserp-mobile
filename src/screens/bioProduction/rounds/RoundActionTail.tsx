// Port of the "new" button of live-repo bioProduction/rounds/RoundRecords.tsx (BioMasterList's
// action tail, shown only with the kind's create permission): opens the kind's form for a new
// record on the page's farm (MeasurementForm, ActivityForm or RoundForm).

import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton } from 'react-native-paper';
import type { BioFarm, RoundMode } from '../../../api/modules/bioProduction/types';
import { dictionary } from '../../../i18n';
import { useBioAccess } from '../shared/useBioAccess';
import ActivityForm from './ActivityForm';
import MeasurementForm from './MeasurementForm';
import RoundForm from './RoundForm';

const text = dictionary.bioProduction.rounds;

type Props = {
  mode: RoundMode;
  farm: BioFarm;
  onNotice: (message: string) => void;
};

export default function RoundActionTail({ mode, farm, onNotice }: Props) {
  const canCreate = useBioAccess().records.kind(mode).create;
  const [formOpen, setFormOpen] = useState(false);

  if (!canCreate) return null;

  const close = () => setFormOpen(false);

  const form = () => {
    if (mode === 'measurement') {
      return <MeasurementForm farm={farm} onClose={close} onNotice={onNotice} />;
    }
    if (mode === 'activity') {
      return <ActivityForm farm={farm} onClose={close} onNotice={onNotice} />;
    }
    return <RoundForm mode={mode} farm={farm} onClose={close} onNotice={onNotice} />;
  };

  return (
    <>
      <IconButton
        icon="plus"
        mode="outlined"
        style={styles.button}
        accessibilityLabel={text.new[mode]}
        onPress={() => setFormOpen(true)}
      />
      {formOpen ? form() : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: { margin: 0, width: 44, height: 44 },
});
