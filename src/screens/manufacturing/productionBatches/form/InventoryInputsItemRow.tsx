// Port of live-repo production/batches/form/InventoryInputsItemRow.jsx, which shows two kinds of
// rows:
// - InventoryInputsItemRow: an input typed in this form, with Edit (the line form in its place)
//   and Remove.
// - SavedConsumptionRow: an inventory consumption the batch already has (the edit form's
//   "Consumptions"): its number, date and store, its items on demand (web's accordion), and
//   Remove, which deletes the consumption on the server after web's confirmation
//   (inventoryConsumptionsApi.remove). The batch's details then reload and the form, still open,
//   gets them (web setIsConsumptionDeletedInside).

import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Divider, IconButton, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import type {
  BatchInventoryConsumption,
  BatchInventoryInput,
  WorkCenter,
} from '../../../../api/modules/manufacturing/types';
import { inventoryConsumptionsApi } from '../../../../api/modules/procurement/inventoryConsumptions/services';
import { useAuth } from '../../../../auth/AuthProvider';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { dictionary } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { readableDate } from '../../../dashboard/format';
import { mfgKeys } from '../../manufacturingQueries';
import { lineUnitSymbol, plainNumber, type ProductionDates, type TrackLineForm } from './batchForm';
import LineCard from './fields/LineCard';
import InventoryInputsItemForm from './InventoryInputsItemForm';

const t = dictionary.manufacturing.batches;
const tips = dictionary.tooltips;

type RowProps = {
  item: BatchInventoryInput;
  index: number;
  workCenter: WorkCenter;
  productionDates: ProductionDates;
  lines: BatchInventoryInput[];
  getLines: () => BatchInventoryInput[];
  trackForm: TrackLineForm;
  onReplace: (line: BatchInventoryInput, index: number) => void;
  onRemove: (index: number) => void;
};

export function InventoryInputsItemRow({
  item,
  index,
  workCenter,
  productionDates,
  lines,
  getLines,
  trackForm,
  onReplace,
  onRemove,
}: RowProps) {
  const { palette } = useAppTheme();
  const [editing, setEditing] = useState(false);
  const isInventory = item.product?.type === 'Inventory';

  if (editing) {
    return (
      <InventoryInputsItemForm
        item={item}
        index={index}
        workCenter={workCenter}
        productionDates={productionDates}
        lines={lines}
        getLines={getLines}
        onSave={onReplace}
        onCloseEdit={() => setEditing(false)}
        ref={(handle) => trackForm(`inputs:edit-${index}`, handle)}
      />
    );
  }

  const unit = lineUnitSymbol(item);
  return (
    <LineCard
      index={index}
      title={item.product?.name ?? ''}
      subtitle={item.remarks || item.description}
      details={[
        { label: tips.consumptionDate, value: readableDate(item.consumption_date) },
        { label: tips.store, value: item.store?.name ?? '' },
        { label: tips.quantity, value: `${item.quantity ?? ''} ${unit}`.trim() },
        ...(isInventory ? [] : [{ label: tips.rate, value: plainNumber(item.rate) }]),
      ]}
      actions={
        <>
          {!item.id ? (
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

type SavedProps = {
  consumption: BatchInventoryConsumption;
  index: number;
  /** The form's snackbar (the form stays open). */
  onNotice: (message: string) => void;
};

export function SavedConsumptionRow({ consumption, index, onNotice }: SavedProps) {
  const { palette } = useAppTheme();
  const { authOrganization } = useAuth();
  const organizationId = authOrganization?.organization.id;
  const queryClient = useQueryClient();
  const [expanded, setExpanded] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // ---------- Delete (web deleteInventoryConsumption) ----------
  const deleteConsumption = useMutation({
    mutationFn: () => inventoryConsumptionsApi.remove(consumption.id),
    onSuccess: (data) => {
      onNotice(data?.message || t.mobile.consumptionDeleted);
      // Web ['showBatchDetails']: every batch's details; the open form gets the reloaded batch.
      void queryClient.invalidateQueries({
        queryKey: mfgKeys.productionBatches.detail(organizationId),
      });
    },
    onError: (error) => onNotice(getErrorMessage(error, t.mobile.deleteFailed)),
  });

  return (
    <>
      <LineCard
        index={index}
        title={consumption.consumptionNo}
        details={[
          { label: tips.consumptionDate, value: readableDate(consumption.consumption_date) },
          { label: tips.store, value: consumption.store?.name ?? '' },
        ]}
        actions={
          <>
            <IconButton
              icon={expanded ? 'minus-box-outline' : 'plus-box-outline'}
              iconColor={expanded ? palette.primary : palette.textSecondary}
              accessibilityLabel={expanded ? t.mobile.hideItems : t.mobile.showItems}
              accessibilityState={{ expanded }}
              style={styles.icon}
              onPress={() => setExpanded((open) => !open)}
            />
            <IconButton
              icon="close-box"
              iconColor={palette.error}
              accessibilityLabel={tips.removeItem}
              disabled={deleteConsumption.isPending}
              style={styles.icon}
              onPress={() => setConfirmOpen(true)}
            />
          </>
        }
      >
        {expanded ? (
          <View style={styles.items}>
            <Text style={[styles.itemsTitle, { color: palette.textPrimary }]}>{t.items}</Text>
            {(consumption.items ?? []).map((consumed, position) => (
              <View key={consumed.id ?? position} style={styles.item}>
                <Divider />
                <View style={styles.itemRow}>
                  <Text style={[styles.itemIndex, { color: palette.textSecondary }]}>
                    {`${position + 1}.`}
                  </Text>
                  <Text style={[styles.grow, { color: palette.textPrimary }]}>
                    {consumed.product?.name}
                  </Text>
                  <Text style={[styles.quantity, { color: palette.textPrimary }]}>
                    {`${consumed.quantity} ${lineUnitSymbol(consumed)}`.trim()}
                  </Text>
                </View>
                {consumed.description ? (
                  <Text style={[styles.description, { color: palette.textSecondary }]}>
                    {consumed.description}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}
      </LineCard>

      <ConfirmDialog
        visible={confirmOpen}
        title={t.dialogs.confirmDelete}
        message={t.dialogs.deleteConsumptionItem}
        confirmLabel={tips.delete}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          // Web hides the confirmation before the request runs.
          setConfirmOpen(false);
          deleteConsumption.mutate();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  icon: { margin: 0, width: 44, height: 44 },
  items: { gap: 6, paddingLeft: 30 },
  itemsTitle: { fontFamily: fonts.bold },
  item: { gap: 4 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 4 },
  itemIndex: { minWidth: 22 },
  grow: { flex: 1 },
  quantity: { fontFamily: fonts.medium },
  description: { fontSize: 13, paddingLeft: 30 },
});
