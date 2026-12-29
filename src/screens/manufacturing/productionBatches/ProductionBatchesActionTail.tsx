// Port of live-repo production/batches/ProductionBatchesActionTail.jsx: the add menu. "Use BOM"
// opens the batch form in mode 'bom' (web ProductionBatchesForm2) and "Manual Input" in mode
// 'manual' (web ProductionBatchesForm). Web checks no permission here (PRODUCTION_BATCHES_CREATE
// is not used); mobile mirrors it and the server decides. Web reads the work center from
// ProductionBatchesContext; here it is the `workCenter` prop, as the form opens in a portal.

import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton, Menu } from 'react-native-paper';
import type { WorkCenter } from '../../../api/modules/manufacturing/types';
import { dictionary } from '../../../i18n';
import ProductionBatchForm, { type ProductionBatchFormProps } from './form/ProductionBatchForm';

const t = dictionary.manufacturing.batchDocument.actionTail;

type Props = {
  workCenter: WorkCenter;
  // The list's snackbar: the form's save message outlives the form.
  onNotice: (message: string) => void;
};

export default function ProductionBatchesActionTail({ workCenter, onNotice }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [formMode, setFormMode] = useState<ProductionBatchFormProps['mode'] | null>(null);

  const open = (mode: ProductionBatchFormProps['mode']) => {
    setMenuOpen(false);
    setFormMode(mode);
  };

  return (
    <>
      <Menu
        visible={menuOpen}
        onDismiss={() => setMenuOpen(false)}
        anchor={
          <IconButton
            icon="plus"
            mode="outlined"
            accessibilityLabel={dictionary.tooltips.actions}
            onPress={() => setMenuOpen(true)}
            style={styles.button}
          />
        }
      >
        <Menu.Item leadingIcon="playlist-plus" title={t.useBom} onPress={() => open('bom')} />
        <Menu.Item
          leadingIcon="plus-circle-outline"
          title={t.manualInput}
          onPress={() => open('manual')}
        />
      </Menu>

      {formMode ? (
        <ProductionBatchForm
          workCenter={workCenter}
          mode={formMode}
          onClose={() => setFormMode(null)}
          onNotice={onNotice}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  button: { margin: 0, width: 44, height: 44 },
});
