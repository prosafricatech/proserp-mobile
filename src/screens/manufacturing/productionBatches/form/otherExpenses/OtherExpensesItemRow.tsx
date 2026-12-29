// Port of live-repo production/batches/form/otherExpenses/OtherExpensesItemRow.jsx: an expense of
// the Other expenses list, with Edit (the line form in its place; not for an expense picked from
// the expenses list) and Remove.

import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { IconButton } from 'react-native-paper';
import type { BatchLedgerExpense } from '../../../../../api/modules/manufacturing/types';
import { dictionary } from '../../../../../i18n';
import { useAppTheme } from '../../../../../theme/ThemeProvider';
import { currencyAmount, plainNumber, type TrackLineForm } from '../batchForm';
import LineCard from '../fields/LineCard';
import OtherExpensesItemForm from './OtherExpensesItemForm';

const tips = dictionary.tooltips;

type Props = {
  item: BatchLedgerExpense;
  index: number;
  trackForm: TrackLineForm;
  onReplace: (line: BatchLedgerExpense, index: number) => void;
  onRemove: (index: number) => void;
};

export default function OtherExpensesItemRow({
  item,
  index,
  trackForm,
  onReplace,
  onRemove,
}: Props) {
  const { palette } = useAppTheme();
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <OtherExpensesItemForm
        item={item}
        index={index}
        onSave={onReplace}
        onCloseEdit={() => setEditing(false)}
        ref={(handle) => trackForm(`expenses:edit-${index}`, handle)}
      />
    );
  }

  const code = item.currency?.code;
  return (
    <LineCard
      index={index}
      title={item.ledger?.name ?? ''}
      subtitle={item.remarks}
      details={[
        { label: tips.quantity, value: plainNumber(item.quantity) },
        { label: tips.rate, value: currencyAmount(item.rate, code) },
        { label: tips.amount, value: currencyAmount(item.rate * item.quantity, code) },
      ]}
      actions={
        <>
          {!item.isFetched ? (
            <IconButton
              icon="pencil-outline"
              accessibilityLabel={tips.editItem}
              style={styles.icon}
              onPress={() => setEditing(true)}
            />
          ) : null}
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
