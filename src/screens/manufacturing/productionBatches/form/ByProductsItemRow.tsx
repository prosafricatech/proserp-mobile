// Port of live-repo production/batches/form/ByProductsItemRow.jsx: a by-product of the list,
// with Edit (the line form in its place) and Remove.

import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton } from 'react-native-paper';
import type { BatchByProduct, WorkCenter } from '../../../../api/modules/manufacturing/types';
import { dictionary } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { lineUnitSymbol, plainNumber, type TrackLineForm } from './batchForm';
import ByProductsItemForm from './ByProductsItemForm';
import LineCard from './fields/LineCard';

const tips = dictionary.tooltips;

type Props = {
  item: BatchByProduct;
  index: number;
  workCenter: WorkCenter;
  getLines: () => BatchByProduct[];
  trackForm: TrackLineForm;
  onReplace: (line: BatchByProduct, index: number) => void;
  onRemove: (index: number) => void;
};

export default function ByProductsItemRow({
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
      <ByProductsItemForm
        item={item}
        index={index}
        workCenter={workCenter}
        getLines={getLines}
        onSave={onReplace}
        onCloseEdit={() => setEditing(false)}
        ref={(handle) => trackForm(`byProducts:edit-${index}`, handle)}
      />
    );
  }

  const unit = lineUnitSymbol(item);
  return (
    <LineCard
      index={index}
      title={item.product?.name ?? ''}
      subtitle={item.remarks}
      details={[
        { label: tips.store, value: item.store?.name ?? '' },
        { label: tips.quantity, value: `${plainNumber(item.quantity)} ${unit}`.trim() },
        // WEB-QUIRK: web shows the market value with the quantity's unit symbol.
        ...(item.market_value
          ? [{ label: tips.marketValue, value: `${plainNumber(item.market_value)} ${unit}`.trim() }]
          : []),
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
