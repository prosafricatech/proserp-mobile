// Port of live-repo production/batches/form/OutputsItemRow.jsx: an output of the list, with Edit
// (the line form in its place) and Remove.

import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton } from 'react-native-paper';
import type { BatchOutput, WorkCenter } from '../../../../api/modules/manufacturing/types';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { lineUnitSymbol, plainNumber, type TrackLineForm } from './batchForm';
import LineCard from './fields/LineCard';
import OutputsItemForm from './OutputsItemForm';

const tips = dictionary.tooltips;

type Props = {
  item: BatchOutput;
  index: number;
  workCenter: WorkCenter;
  getLines: () => BatchOutput[];
  trackForm: TrackLineForm;
  onReplace: (line: BatchOutput, index: number) => void;
  onRemove: (index: number) => void;
};

export default function OutputsItemRow({
  item,
  index,
  workCenter,
  getLines,
  trackForm,
  onReplace,
  onRemove,
}: Props) {
  const { palette } = useAppTheme();
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <OutputsItemForm
        item={item}
        index={index}
        workCenter={workCenter}
        getLines={getLines}
        onSave={onReplace}
        onCloseEdit={() => setEditing(false)}
        ref={(handle) => trackForm(`outputs:edit-${index}`, handle)}
      />
    );
  }

  return (
    <LineCard
      index={index}
      title={item.product?.name ?? ''}
      subtitle={item.remarks}
      details={[
        { label: tips.store, value: item.store?.name ?? '' },
        {
          label: tips.quantity,
          value: `${plainNumber(item.quantity)} ${lineUnitSymbol(item)}`.trim(),
        },
        { label: tips.valuePercentage, value: `${plainNumber(item.value_percentage)}%` },
      ]}
      actions={
        <>
          <IconButton
            icon="pencil-outline"
            accessibilityLabel={tips.editItem}
            style={styles.icon}
            onPress={() => setEditing(true)}
          />
          <IconButton
            icon="close-box"
            iconColor={palette.error}
            accessibilityLabel={tips.removeItem}
            style={styles.icon}
            onPress={() => onRemove(index)}
          />
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  icon: { margin: 0, width: 44, height: 44 },
});
