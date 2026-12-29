import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Portal, ProgressBar, Snackbar, Text } from 'react-native-paper';
import { getErrorMessage } from '../../../../api/client';
import { productsApi } from '../../../../api/modules/procurement/products/services';
import type { Product, SecondaryUnit } from '../../../../api/modules/procurement/products/types';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import { dictionary, format } from '../../../../i18n';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { procurementOptionsKey } from '../../shared/useProcurementOptions';
import { productKeys, useOrganizationId } from '../productsShared';
import EditSecondaryUnitForm from './EditSecondaryUnitForm';

const t = dictionary.procurement.products.list;
const extra = dictionary.procurementExtra.products.secondaryUnits;

// Port of live-repo productsListItem/secondaryUnits/SecondaryUnits.jsx with its
// SecondaryUnitsItemAction (edit and delete; web puts no permission gate on these two).
export default function SecondaryUnits({ product }: { product: Product }) {
  const { palette } = useAppTheme();
  const organizationId = useOrganizationId();
  const queryClient = useQueryClient();
  const [editUnit, setEditUnit] = useState<SecondaryUnit | null>(null);
  const [deleteUnit, setDeleteUnit] = useState<SecondaryUnit | null>(null);
  const [notice, setNotice] = useState('');

  // ---- Query ----
  // Web loads them once the accordion is expanded; this component only mounts then.
  const unitsQuery = useQuery({
    queryKey: productKeys.secondaryUnits(organizationId, product.id),
    queryFn: () => productsApi.secondaryUnits(product.id),
  });
  const secondaryUnits = unitsQuery.data ?? [];

  // ---- Delete ----
  const deleteMutation = useMutation({
    mutationFn: (unitId: number) =>
      productsApi.deleteSecondaryUnit({ productId: product.id, unitId }),
    onSuccess: () => {
      setNotice(t.secondaryForm.messages.deleteSuccess);
      void queryClient.invalidateQueries({
        queryKey: productKeys.secondaryUnits(organizationId, product.id),
      });
      void queryClient.invalidateQueries({
        queryKey: procurementOptionsKey(organizationId, 'products'),
      });
    },
    onError: (error) => setNotice(getErrorMessage(error, extra.deleteFailed)),
  });

  return (
    <View>
      {unitsQuery.isLoading ? <ProgressBar indeterminate /> : null}

      {secondaryUnits.length > 0
        ? secondaryUnits.map((secondaryUnit) => (
            <View key={secondaryUnit.id} style={[styles.row, { borderColor: palette.divider }]}>
              <View style={styles.cells}>
                <Text
                  style={[styles.name, { color: palette.textPrimary }]}
                  accessibilityLabel={`${t.secondaryForm.labels.unitName}: ${secondaryUnit.name}`}
                >
                  {secondaryUnit.name}
                </Text>
                <Text
                  variant="bodySmall"
                  style={{ color: palette.textSecondary }}
                  accessibilityLabel={`${t.secondaryForm.labels.symbol}: ${secondaryUnit.unit_symbol ?? ''}`}
                >
                  {secondaryUnit.unit_symbol}
                </Text>
                <Text
                  style={{ color: palette.textPrimary }}
                  accessibilityLabel={`${t.secondaryForm.labels.conversionFactor}: ${secondaryUnit.conversion_factor}`}
                >
                  {secondaryUnit.conversion_factor}
                </Text>
              </View>
              <IconButton
                icon="pencil-outline"
                size={20}
                accessibilityLabel={format(t.secondaryForm.actionsTitle.edit, {
                  unitName: secondaryUnit.name,
                })}
                onPress={() => setEditUnit(secondaryUnit)}
              />
              <IconButton
                icon="delete-outline"
                size={20}
                iconColor={palette.error}
                accessibilityLabel={format(t.secondaryForm.actionsTitle.delete, {
                  unitName: secondaryUnit.name,
                })}
                onPress={() => setDeleteUnit(secondaryUnit)}
              />
            </View>
          ))
        : !unitsQuery.isLoading && (
            <View style={[styles.alert, { borderColor: palette.info }]}>
              <Text style={{ color: palette.textPrimary }}>{t.alert.info}</Text>
            </View>
          )}

      {editUnit ? (
        <EditSecondaryUnitForm
          product={product}
          unit={editUnit}
          onClose={() => setEditUnit(null)}
          onNotice={setNotice}
        />
      ) : null}
      <ConfirmDialog
        visible={!!deleteUnit}
        title={t.secondaryDialog.showDialog.title}
        message={t.secondaryDialog.showDialog.content}
        confirmLabel={t.secondaryDialog.dialogActions.yes}
        onCancel={() => setDeleteUnit(null)}
        onConfirm={() => {
          if (deleteUnit) deleteMutation.mutate(deleteUnit.id);
          setDeleteUnit(null);
        }}
      />
      <Portal>
        <Snackbar visible={!!notice} onDismiss={() => setNotice('')} duration={2800}>
          {notice}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, paddingLeft: 8 },
  cells: { flex: 1, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 16 },
  name: { minWidth: 80 },
  alert: { borderWidth: 1, borderRadius: 8, padding: 12, marginTop: 4 },
});
