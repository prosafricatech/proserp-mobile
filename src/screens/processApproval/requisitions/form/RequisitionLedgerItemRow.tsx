import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton, Text } from 'react-native-paper';
import type { LedgerOption } from '../../../../api/modules/accounts/ledgers/services';
import type { MeasurementUnit } from '../../../../api/modules/masters/types';
import type { RequisitionItem } from '../../../../api/modules/processApproval/requisitions/services';
import { dictionary, format } from '../../../../i18n';
import { fonts } from '../../../../theme/palette';
import { useAppTheme } from '../../../../theme/ThemeProvider';
import { RelatableViewButton, relatableKindOfType } from '../documents/RelatableViewActions';
import { formatAmount } from './itemMath';
import RequisitionLedgerItemForm, { relatableLabel } from './RequisitionLedgerItemForm';

const t = dictionary.processApproval.form;

type Props = {
  item: RequisitionItem;
  index: number;
  ledgers: LedgerOption[];
  units: MeasurementUnit[];
  currencyId?: number;
  onChange: (item: RequisitionItem) => void;
  onRemove: () => void;
};

// Port of live-repo RequisitionLedgerItemRow.tsx: one added ledger line, editable in place.
export default function RequisitionLedgerItemRow({
  item,
  index,
  ledgers,
  units,
  currencyId,
  onChange,
  onRemove,
}: Props) {
  const { palette } = useAppTheme();
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <RequisitionLedgerItemForm
        ledgers={ledgers}
        units={units}
        currencyId={currencyId}
        item={item}
        onClose={() => setEditing(false)}
        onSave={(updated) => {
          onChange(updated);
          setEditing(false);
        }}
      />
    );
  }

  const unit = item.unit_symbol ?? item.measurement_unit?.symbol ?? '';
  const amount = item.amount ?? (item.quantity ?? 0) * (item.rate ?? 0);
  const relatedKind = relatableKindOfType(item.relatable_type);

  return (
    <View style={[styles.card, { borderColor: palette.divider, backgroundColor: palette.paper }]}>
      <View style={styles.header}>
        <Text style={[styles.index, { color: palette.textSecondary }]}>{index + 1}.</Text>
        <View style={styles.grow}>
          <Text style={[styles.name, { color: palette.textPrimary }]}>{item.ledger?.name}</Text>
          {item.remarks ? (
            <Text variant="bodySmall" style={{ color: palette.textSecondary }}>
              {item.remarks}
            </Text>
          ) : null}
          {item.relatable_id ? (
            <View style={styles.related}>
              <Text variant="bodySmall" style={[styles.shrink, { color: palette.primary }]}>
                {item.relatable ? relatableLabel(item.relatable) : item.relatableNo}
              </Text>
              {/* Web's eye opens the related purchase order, certificate or bill. */}
              {relatedKind ? (
                <RelatableViewButton
                  kind={relatedKind}
                  id={item.relatable?.id ?? item.relatable_id}
                  accessibilityLabel={format(t.ledgerItem.viewDetails, {
                    type:
                      relatedKind === 'order'
                        ? t.ledgerItem.typeOrder
                        : relatedKind === 'bill'
                          ? t.ledgerItem.typeBill
                          : t.ledgerItem.typeCertificate,
                  })}
                />
              ) : null}
            </View>
          ) : null}
        </View>
        <IconButton
          icon="pencil-outline"
          size={18}
          accessibilityLabel={t.extra.edit}
          onPress={() => setEditing(true)}
        />
        <IconButton
          icon="close"
          size={18}
          iconColor={palette.error}
          accessibilityLabel={t.extra.remove}
          onPress={onRemove}
        />
      </View>
      <View style={styles.figures}>
        <Text style={{ color: palette.textSecondary }}>
          {`${item.quantity ?? 0} ${unit} × ${formatAmount(item.rate ?? 0)}`}
        </Text>
        <Text style={[styles.total, { color: palette.textPrimary }]}>{formatAmount(amount)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 12, padding: 12 },
  header: { flexDirection: 'row', alignItems: 'center' },
  index: { marginRight: 6 },
  grow: { flex: 1 },
  related: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  shrink: { flexShrink: 1 },
  name: { fontFamily: fonts.semiBold },
  figures: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 4 },
  total: { fontFamily: fonts.semiBold },
});
