// Port of live-repo bioProduction/BioActionTail.tsx as the production units list uses it, with
// the "add several units at once" button web puts beside it (ProductionUnits.tsx extraActions).
// Both show only to those who may create units: one opens BulkUnitsForm, the other
// ProductionUnitForm for a new unit.

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from 'react-native-paper';
import { dictionary } from '../../../i18n';
import { useBioAccess } from '../shared/useBioAccess';
import BulkUnitsForm from './BulkUnitsForm';
import ProductionUnitForm from './ProductionUnitForm';

const text = dictionary.bioProduction.productionUnits;

type Props = { onNotice: (message: string) => void };

export default function ProductionUnitActionTail({ onNotice }: Props) {
  const access = useBioAccess().master('productionUnits');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);

  if (!access.create) return null;

  return (
    <View style={styles.row}>
      <IconButton
        icon="playlist-plus"
        mode="outlined"
        style={styles.button}
        accessibilityLabel={text.bulk.open}
        onPress={() => setBulkOpen(true)}
      />
      <IconButton
        icon="plus"
        mode="outlined"
        style={styles.button}
        accessibilityLabel={text.new}
        onPress={() => setFormOpen(true)}
      />

      {bulkOpen ? <BulkUnitsForm onClose={() => setBulkOpen(false)} onSaved={onNotice} /> : null}
      {formOpen ? (
        <ProductionUnitForm onClose={() => setFormOpen(false)} onSaved={onNotice} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  button: { margin: 0, width: 44, height: 44 },
});
